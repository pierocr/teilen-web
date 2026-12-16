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
const admin = { session: text(100), revision: z.uuid().nullable() };
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("login"), password: z.string().max(256) }),
  z.object({ action: z.literal("save"), ...admin, settings, reset: z.boolean() }),
  z.object({ action: z.literal("draw"), ...admin, repeat: z.boolean() }),
  z.object({ action: z.literal("open"), token: access }),
  z.object({ action: z.literal("reveal"), token: access }),
  z.object({ action: z.literal("edit"), token: access, wishes }),
]);

const token = () => randomBytes(32).toString("base64url");
function equal(a: string, b: string) {
  const digest = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(digest(a), digest(b));
}
function sign(expiry: string, password: string) {
  return expiry + "." + createHmac("sha256", password).update("amigo-secreto:" + expiry).digest("base64url");
}

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}
const fail = (error: string, code = 400) => json({ error }, code);
const expired = () => fail("Este enlace ya no sirve. Pide el enlace más reciente a quien organiza.", 403);
const conflict = () => fail("El grupo cambió en otra pestaña. Vuelve a entrar para ver la última versión.", 409);

function panel(state: State | null, revision: string | null): Panel {
  return { revision, settings: state?.settings ?? null, tokens: state?.tokens ?? [],
    groupToken: state?.groupToken, instant: state?.instant };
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
      const { state, revision } = await readEvent();
      if (!state) return expired();
      const me = state.tokens.findIndex(t => equal(t, input.token));
      if (me === -1) {
        if (input.action !== "open" || !equal(state.groupToken, input.token)) return expired();
        return json(invitation(state, null));
      }
      if (input.action === "reveal") return json(state.settings.people[state.recipients[me]]);
      if (input.action === "edit") {
        state.settings.people[me].wishes = input.wishes;
        if (!await writeEvent(revision, state)) return conflict();
      }
      return json(invitation(state, me));
    }

    const password = process.env.AMIGO_SECRETO_ADMIN;
    if (!password || password.length < 16 || password.length > 256)
      return fail("Falta configurar la clave de organización en el servidor.", 503);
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
    if (current.revision !== input.revision) return conflict();
    let state = current.state;
    if (input.action === "save") {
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
        tokens: changed ? [] : state?.tokens ?? [], recipients: changed ? [] : state?.recipients ?? [] };
    } else {
      if (!state) return fail("Primero guarda los datos del evento.");
      if (Boolean(state.tokens.length) !== input.repeat) return fail("Confirma si quieres repetir el sorteo.");
      const { people, exclusions } = state.settings;
      const result = draw(people.length, exclusions);
      if (!result) return fail("No hay un sorteo posible con esas exclusiones.");
      state.recipients = result;
      state.tokens = people.map(token);
      if (input.repeat) state.groupToken = token();
    }
    const revision = await writeEvent(current.revision, state);
    return revision ? json(panel(state, revision)) : conflict();
  } catch {
    return fail("No pudimos acceder al evento. Revisa la configuración del servidor o inténtalo de nuevo.", 503);
  }
}
