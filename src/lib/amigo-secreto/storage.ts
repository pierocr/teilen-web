import "server-only";
import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import type { Settings } from "./model";

export type State = {
  settings: Settings;
  instant: string;
  groupToken: string;
  tokens: string[];
  recipients: number[];
};

type Row = { revision: string; ciphertext: string };
const table = "amigo_secreto";

function key() {
  const value = process.env.AMIGO_SECRETO_KEY;
  if (!value || !/^[a-f0-9]{64}$/i.test(value)) throw Error("key");
  return Buffer.from(value, "hex");
}

function encrypt(state: State) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(JSON.stringify(state), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64");
}

function decrypt(value: string): State {
  const bytes = Buffer.from(value, "base64");
  const cipher = createDecipheriv("aes-256-gcm", key(), bytes.subarray(0, 12));
  cipher.setAuthTag(bytes.subarray(12, 28));
  return JSON.parse(Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()]).toString("utf8"));
}

function supabase() {
  const dbKey = process.env.AMIGO_SECRETO_DB_KEY;
  if (!dbKey || !/^[a-f0-9]{64}$/.test(dbKey)) throw Error("database configuration");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      headers: { "x-amigo-secreto": dbKey },
      fetch: (input, init) => fetch(input, { ...init, cache: "no-store", redirect: "error" }),
    },
  });
}

// Explicit alternative for local use or a persistent volume. Never auto-fallback
// on a database failure, which could create two independent draws.
async function sqlite<T>(path: string, run: (db: import("node:sqlite").DatabaseSync) => T) {
  if (process.env.VERCEL) throw Error("ephemeral disk");
  const { DatabaseSync } = await import("node:sqlite");
  const db = new DatabaseSync(path);
  try {
    db.exec("PRAGMA busy_timeout=3000; CREATE TABLE IF NOT EXISTS event (id INTEGER PRIMARY KEY, revision TEXT NOT NULL, ciphertext TEXT NOT NULL)");
    return run(db);
  } finally {
    db.close();
  }
}

export async function readEvent() {
  key();
  const path = process.env.AMIGO_SECRETO_SQLITE;
  let row: Row | null | undefined;
  if (path) {
    row = await sqlite(path, db => db.prepare("SELECT * FROM event WHERE id=1").get() as Row | undefined);
  } else {
    const { data, error } = await supabase().from(table).select("revision,ciphertext").eq("id", true).single();
    if (error) throw error;
    if (!data.ciphertext) return { revision: data.revision, state: null };
    row = data;
  }
  return row ? { revision: row.revision, state: decrypt(row.ciphertext) } : { revision: null, state: null };
}

// Atomic compare-and-swap prevents an outdated tab from undoing a redraw.
export async function writeEvent(previous: string | null, state: State) {
  const row = { revision: randomUUID(), ciphertext: encrypt(state) };
  const path = process.env.AMIGO_SECRETO_SQLITE;
  if (path) {
    const changes = await sqlite(path, db => previous
      ? db.prepare("UPDATE event SET revision=?, ciphertext=? WHERE id=1 AND revision=?").run(row.revision, row.ciphertext, previous).changes
      : db.prepare("INSERT OR IGNORE INTO event VALUES (1,?,?)").run(row.revision, row.ciphertext).changes);
    return changes ? row.revision : null;
  }
  if (!previous) throw Error("missing revision");
  const { data, error } = await supabase().from(table).update(row)
    .eq("id", true).eq("revision", previous).select("revision").maybeSingle();
  if (error) throw error;
  return data?.revision as string | undefined;
}
