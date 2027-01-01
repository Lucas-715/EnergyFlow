import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";
import { readFileSync, readdirSync, mkdirSync } from "node:fs";
import { join } from "node:path";
export type Query = <T = Record<string, unknown>>(
  sql: string,
  args?: unknown[],
) => Promise<T[]>;

export async function connect() {
  const pool = process.env.DATABASE_URL
    ? new Pool({ connectionString: process.env.DATABASE_URL })
    : null;
  const path = process.env.FLOW_DB || ".local/postgres";
  if (!pool && path !== "memory://") mkdirSync(path, { recursive: true });
  const embedded = pool ? null : await PGlite.create(path);
  const query: Query = async (sql, args = []) =>
    pool
      ? (await pool.query(sql, args)).rows
      : (await embedded!.query(sql, args)).rows;
  async function tx<T>(job: (q: Query) => Promise<T>) {
    if (embedded)
      return embedded.transaction(async (db) =>
        job(
          async <T>(sql: string, args: unknown[] = []) =>
            (await db.query<T>(sql, args)).rows,
        ),
      );
    const c = await pool!.connect();
    try {
      await c.query("BEGIN");
      const data = await job(
        async (sql, args = []) => (await c.query(sql, args)).rows,
      );
      await c.query("COMMIT");
      return data;
    } catch (e) {
      await c.query("ROLLBACK");
      throw e;
    } finally {
      c.release();
    }
  }
  const root = "infra/migrations";
  await query(
    "CREATE TABLE IF NOT EXISTS migrations(name text PRIMARY KEY, applied_at timestamptz DEFAULT now())",
  );
  for (const name of readdirSync(root)
    .filter((n) => n.endsWith(".sql"))
    .sort()) {
    if (
      (await query("SELECT name FROM migrations WHERE name=$1", [name])).length
    )
      continue;
    const sql = readFileSync(join(root, name), "utf8");
    await tx(async (q) => {
      for (const statement of sql.split(";"))
        if (statement.trim()) await q(statement);
      await q("INSERT INTO migrations(name) VALUES($1)", [name]);
    });
  }
  return {
    query,
    tx,
    close: async () => {
      if (pool) await pool.end();
      else await embedded!.close();
    },
  };
}
export type Store = Awaited<ReturnType<typeof connect>>;
