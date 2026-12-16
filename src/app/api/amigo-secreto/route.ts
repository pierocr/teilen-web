import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { draw } from "@/lib/amigo-secreto/draw";
import { eventInstant, type Invitation, type Panel } from "@/lib/amigo-secreto/model";
import { readEvent, writeEvent, type State } from "@/lib/amigo-secreto/storage";

export const runtime = "nodejs";

const text = (max: number) => z.string().trim().min(1).max(max);
const wishes = z.string().trim().max(600);
const index = z.number().int().nonnegative();
const settings = z.object({
  group: text(80), title: text(100), address: text(240),
  date: z.iso.date(), time: z.iso.time({ precision: -1 }),
  people: z.array(z.object({ name: text(60), wishes })).min(2).max(100),
  exclusions: z.array(z.tuple([index, index])).max(4950),
});
const access = z.string().regex(/^[\w-]{43}$/);
const personal = { token: access, code: z.string().regex(/^(?:\d{4}|\d{8})$/).optional() };
const admin = { session: text(100), revision: z.uuid().nullable() };
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("login"), password: z.string().max(256) }),
  z.object({ action: z.literal("save"), ...admin, settings, reset: z.boolean() }),
  z.object({ action: z.literal("remove"), ...admin, scope: z.enum(["draw", "event"]), confirmation: z.literal("ELIMINAR") }),
  z.object({ action: z.literal("draw"), ...admin, repeat: z.boolean() }),
  z.object({ action: z.literal("status"), ...admin }),
  z.object({ action: z.literal("open"), ...personal }),
  z.object({ action: z.literal("reveal"), ...personal }),
  z.object({ action: z.literal("edit"), ...personal, wishes }),
]);

const token = () => randomBytes(32).toString("base64url");
function equal(a: string, b: string) {
  const digest = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(digest(a), digest(b));
}
function sign(expiry: string, password: string) {
  // The password alone cannot sign a session. Changing it invalidates existing sessions.
  const signature = createHmac("sha256", process.env.AMIGO_SECRETO_KEY!)
    .update("amigo-secreto/admin/v2/" + expiry + "/" + password).digest("base64url");
  return expiry + "." + signature;
}

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}
const fail = (error: string, code = 400) => json({ error }, code);
const expired = () => fail("Este enlace ya no sirve. Pide el enlace más reciente a quien organiza.", 403);
const conflict = () => fail("El grupo cambió en otra pestaña. Vuelve a entrar para ver la última versión.", 409);

// Bind every code to its own random link. Existing draws also get codes
// without having to rewrite the event, change recipients or rotate links.
function codes(tokens: string[], legacy = false) {
  const used = new Set<string>();
  return tokens.map(value => {
    let retry = 0;
    let code: string;
    do {
      const digest = createHmac("sha256", process.env.AMIGO_SECRETO_KEY!)
        .update(`amigo-secreto/code/v${legacy ? 1 : 2}/${value}/${retry++}`).digest();
      const number = digest.readUIntBE(0, 6);
      code = legacy ? String(number % 100000000).padStart(8, "0") : String(1000 + number % 9000);
    } while (used.has(code));
    used.add(code);
    return code;
  });
}

const failures = new Map<string, { count: number; until: number }>();
function checkCode(state: State, me: number, code: string) {
  const id = createHash("sha256").update(state.tokens[me]).digest("hex");
  const now = Date.now();
  for (const [key, value] of failures) if (now >= value.until) failures.delete(key);
  const attempts = failures.get(id) ?? { count: 0, until: now + 60000 };
  if (attempts.count >= 6) return fail("Espera un minuto antes de volver a intentar.", 429);
  // Previously sent eight-digit invitations stay valid until that draw ends.
  const legacy = code.length === 8 && state.codeVersion === undefined;
  if (!equal(code, codes(state.tokens, legacy)[me])) {
    attempts.count++;
    failures.set(id, attempts);
    return fail("Ese código no corresponde a este enlace.", 403);
  }
  failures.delete(id);
}

function panel(state: State | null, revision: string | null): Panel {
  return { revision, settings: state?.settings ?? null, tokens: state?.tokens ?? [],
    codes: codes(state?.tokens ?? []), viewed: (state?.tokens ?? []).map((_, i) => state?.viewed?.[i] ?? null), groupToken: state?.groupToken, instant: state?.instant };
}

function invitation(state: State, me: number | null): Invitation {
  const { group, title, date, time, address, people } = state.settings;
  return { group, title, date, time, address, people, instant: state.instant, me };
}

// Per-instance backstop. Also rate-limit the login route at the host.
let attempts = 0;
let until = 0;
export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.startsWith("application/json") ||
      request.headers.get("sec-fetch-site") === "cross-site") return fail("Solicitud inválida.", 403);
  if (Number(request.headers.get("content-length")) > 512000) return fail("Formulario demasiado largo.", 413);
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("Revisa los datos y el formato del enlace.");
  const input = parsed.data;
  try {
    if ("token" in input) {
      let { state, revision } = await readEvent();
      if (!state) return expired();
      const me = state.tokens.findIndex(t => equal(t, input.token));
      if (me === -1) {
        if (input.action !== "open" || !equal(state.groupToken, input.token)) return expired();
        return json(invitation(state, null));
      }
      if (!input.code) {
        if (input.action === "open") return json({ locked: true });
        return fail("Ingresa tu código personal.", 403);
      }
      const denied = checkCode(state, me, input.code);
      if (denied) return denied;
      if (input.action === "reveal") {
        for (let attempt = 0; attempt < 5; attempt++) {
          if (!state || state.tokens[me] !== input.token) return expired();
          const deniedAgain = checkCode(state, me, input.code);
          if (deniedAgain) return deniedAgain;
          const recipient = state.settings.people[state.recipients[me]];
          if (!recipient) return expired();
          if (state.viewed?.[me]) return json(recipient);
          state.viewed = state.tokens.map((_, i) => i === me ? true : state!.viewed?.[i] ?? null);
          if (await writeEvent(revision, state)) return json(recipient);
          ({ state, revision } = await readEvent());
        }
        return conflict();
      }
      if (input.action === "edit") {
        state.settings.people[me].wishes = input.wishes;
        if (!await writeEvent(revision, state)) return conflict();
      }
      return json(invitation(state, me));
    }

    const password = process.env.AMIGO_SECRETO_ADMIN;
    if (!password) return fail("Falta configurar la clave de organización en el servidor.", 503);
    if (password.length < 8 || password.length > 256)
      return fail("La clave configurada en el servidor debe tener entre 8 y 256 caracteres.", 503);
    if (input.action === "login") {
      if (Date.now() > until) { attempts = 0; until = Date.now() + 60000; }
      if (attempts >= 10) return fail("Espera un minuto antes de volver a intentar.", 429);
      if (!equal(input.password, password)) { attempts++; return fail("La clave no coincide.", 401); }
      const { state, revision } = await readEvent();
      return json({ ...panel(state, revision), session: sign(String(Date.now() + 3600000), password) });
    }

    const expiry = input.session.split(".")[0];
    if (!(Number(expiry) > Date.now()) || !equal(sign(expiry, password), input.session))
      return fail("Tu sesión terminó. Vuelve a ingresar la clave.", 401);
    const current = await readEvent();
    if (input.action === "status") return json(panel(current.state, current.revision));
    if (current.revision !== input.revision) return conflict();
    let state = current.state;
    if (input.action === "remove") {
      if (!state) return fail("Ya no hay un evento activo.");
      if (input.scope === "draw" && !state.tokens.length) return fail("Aún no se ha hecho el sorteo.");
      state = input.scope === "event" ? null : {
        settings: state.settings, instant: state.instant, groupToken: token(), tokens: [], recipients: [],
      };
    } else if (input.action === "save") {
      const next = input.settings;
      const instant = eventInstant(next.date, next.time);
      if (!instant) return fail("Elige otra hora. Esa hora no es válida o se repite en Santiago.");
      const names = next.people.map(p => p.name.normalize().toLowerCase());
      if (new Set(names).size !== names.length) return fail("Hay nombres repetidos. Agrega una inicial para distinguirlos.");
      if (next.exclusions.some(([a, b]) => a === b || !names[a] || !names[b])) return fail("Revisa las exclusiones.");
      if (!draw(names.length, next.exclusions)) return fail("No hay un sorteo posible. Revisa las exclusiones o agrega participantes.");
      const prev = state?.settings;
      const changed = prev && (JSON.stringify(prev.people.map(p => p.name)) !== JSON.stringify(next.people.map(p => p.name))
        || JSON.stringify(prev.exclusions) !== JSON.stringify(next.exclusions));
      if (changed && !input.reset) return fail("Confirma el cambio de participantes o exclusiones.");
      for (const person of next.people) {
        const existing = prev?.people.find(p => p.name === person.name);
        if (existing) person.wishes = existing.wishes;
      }
      state = { settings: next, instant, groupToken: state && !changed ? state.groupToken : token(),
        codeVersion: state?.codeVersion, tokens: changed ? [] : state?.tokens ?? [], recipients: changed ? [] : state?.recipients ?? [], viewed: changed ? undefined : state?.viewed };
    } else {
      if (!state) return fail("Primero guarda los datos del evento.");
      if (Boolean(state.tokens.length) !== input.repeat) return fail("Confirma si quieres repetir el sorteo.");
      const { people, exclusions } = state.settings;
      const result = draw(people.length, exclusions);
      if (!result) return fail("No hay un sorteo posible con esas exclusiones.");
      state.recipients = result;
      state.tokens = people.map(token);
      state.viewed = people.map(() => false);
      state.codeVersion = 2;
      if (input.repeat) state.groupToken = token();
    }
    const revision = await writeEvent(current.revision, state);
    return revision ? json(panel(state, revision)) : conflict();
  } catch {
    return fail("No pudimos acceder al evento. Revisa la configuración del servidor o inténtalo de nuevo.", 503);
  }
}
