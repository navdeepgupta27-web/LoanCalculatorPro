import "server-only";

import { createClient, type Client, type InArgs } from "@libsql/client";
import { createHash } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";

import { COLUMN_ADDITIONS, SCHEMA_STATEMENTS } from "./schema";

/**
 * SQLite access layer.
 *
 * Local development writes to a plain `.db` file on disk. Production on a
 * serverless host points `DATABASE_URL` at Turso (hosted libSQL, wire- and
 * SQL-compatible with SQLite) because serverless filesystems are read-only and
 * ephemeral — a local file would silently lose every write between invocations.
 * The query code below is identical either way.
 */

const DEFAULT_LOCAL_URL = "file:./data/loancalculatorpro.db";

declare global {
  // Reused across hot reloads in dev so we do not leak connections.
  var __lcpDb: { client: Client; ready: Promise<void> } | undefined;
}

/**
 * Turso's dashboard hands you TURSO_DATABASE_URL and TURSO_AUTH_TOKEN, so both
 * spellings are accepted. DATABASE_URL wins when set, since it is the name
 * used throughout the documentation here.
 */
function resolveUrl(): string {
  const url =
    process.env.DATABASE_URL?.trim() ||
    process.env.TURSO_DATABASE_URL?.trim() ||
    DEFAULT_LOCAL_URL;
  if (!url.startsWith("file:")) return url;

  // A file-backed database is a development convenience only; production runs
  // against Turso over the network. Resolving the path at build time would make
  // the bundler trace the entire project into the serverless output, so this
  // branch is confined to dev.
  if (process.env.NODE_ENV === "production") return url;

  const filePath = resolve(/* turbopackIgnore: true */ process.cwd(), url.slice("file:".length));
  try {
    mkdirSync(dirname(filePath), { recursive: true });
  } catch {
    /* directory already exists, or the FS is read-only — surfaced on first query */
  }
  return `file:${filePath}`;
}

function build(): { client: Client; ready: Promise<void> } {
  const url = resolveUrl();
  const authToken =
    process.env.DATABASE_AUTH_TOKEN?.trim() ||
    process.env.TURSO_AUTH_TOKEN?.trim() ||
    undefined;

  if (process.env.NODE_ENV === "production" && url.startsWith("file:") && process.env.VERCEL) {
    console.warn(
      "[db] DATABASE_URL is a local file but the app is running on Vercel. " +
        "Writes will not persist — point DATABASE_URL at a Turso database.",
    );
  }

  const client = createClient({ url, authToken });
  const ready = (async () => {
    // Order matters. CREATE TABLE IF NOT EXISTS does nothing to a table that
    // already exists, so a column added in a later release only arrives via
    // ALTER — and an index over that column has to come after the ALTER, not
    // before it. Tables, then columns, then indexes.
    //
    // Each phase is a single batch, which is a single network round trip.
    // This used to run all 25 statements one at a time, and every cold
    // serverless start waited for them before it could render anything. With
    // the functions in Washington and the database in Asia that was roughly
    // five seconds per cold start — measured, alongside page responses of 8
    // and 20 seconds — and on a site this quiet nearly every visit from a
    // crawler is a cold one.
    const isIndex = (s: string) => /^\s*CREATE\s+(UNIQUE\s+)?INDEX/i.test(s);

    await client.batch(SCHEMA_STATEMENTS.filter((s) => !isIndex(s)), "write");

    // SQLite has no ADD COLUMN IF NOT EXISTS. Rather than attempt every ALTER
    // and swallow "duplicate column" each time, read the existing columns in
    // one batch and only alter what is genuinely missing — normally nothing.
    const additions = COLUMN_ADDITIONS.map((sql) => {
      const m = sql.match(/ALTER\s+TABLE\s+(\w+)\s+ADD\s+COLUMN\s+(\w+)/i);
      return { sql, table: m?.[1], column: m?.[2] };
    });
    const tables = [
      ...new Set(additions.map((a) => a.table).filter((t): t is string => Boolean(t))),
    ];
    const present = new Set<string>();
    if (tables.length > 0) {
      const infos = await client.batch(
        tables.map((t) => `PRAGMA table_info(${t})`),
        "read",
      );
      infos.forEach((rs, i) => {
        for (const row of rs.rows) present.add(`${tables[i]}.${String(row.name)}`);
      });
    }

    for (const a of additions) {
      // An addition this parser does not recognise is still attempted, so a
      // differently phrased statement can never be silently skipped.
      if (a.table && a.column && present.has(`${a.table}.${a.column}`)) continue;
      try {
        await client.execute(a.sql);
      } catch (error) {
        const message = String((error as Error)?.message ?? error).toLowerCase();
        if (!message.includes("duplicate column")) {
          console.error("[db] column addition failed:", a.sql, error);
        }
      }
    }

    const indexes = SCHEMA_STATEMENTS.filter(isIndex);
    if (indexes.length > 0) await client.batch(indexes, "write");
  })();

  return { client, ready };
}

function handle() {
  if (!globalThis.__lcpDb) globalThis.__lcpDb = build();
  return globalThis.__lcpDb;
}

/** Returns a client with the schema guaranteed to exist. */
export async function db(): Promise<Client> {
  const h = handle();
  await h.ready;
  return h.client;
}

/* ------------------------------------------------------------------ */
/* Query helpers                                                       */
/* ------------------------------------------------------------------ */

type Row = Record<string, unknown>;

export async function all<T = Row>(sql: string, args: InArgs = []): Promise<T[]> {
  const client = await db();
  const rs = await client.execute({ sql, args });
  return rs.rows as unknown as T[];
}

export async function one<T = Row>(sql: string, args: InArgs = []): Promise<T | null> {
  const rows = await all<T>(sql, args);
  return rows[0] ?? null;
}

export async function run(sql: string, args: InArgs = []) {
  const client = await db();
  return client.execute({ sql, args });
}

/** Single scalar (COUNT, SUM, …) with a fallback when the table is empty. */
export async function scalar<T = number>(sql: string, args: InArgs = [], fallback?: T): Promise<T> {
  const row = await one<Row>(sql, args);
  if (!row) return fallback as T;
  const first = Object.values(row)[0];
  return (first ?? fallback) as T;
}

/* ------------------------------------------------------------------ */
/* Privacy                                                             */
/* ------------------------------------------------------------------ */

/**
 * One-way hash of a visitor IP. We never store raw addresses — the hash is
 * only used to rate-limit logins and to count unique visitors, and it cannot
 * be reversed back to an address.
 */
export function hashIp(ip: string | null | undefined): string {
  const salt = process.env.IP_SALT || "loancalculatorpro-default-salt";
  return createHash("sha256").update(`${salt}:${ip ?? "unknown"}`).digest("hex").slice(0, 32);
}

/** Best-effort client IP from the proxy headers Vercel and Nginx set. */
export function clientIp(headers: Headers): string {
  const fwd = headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return headers.get("x-real-ip") || headers.get("cf-connecting-ip") || "unknown";
}
