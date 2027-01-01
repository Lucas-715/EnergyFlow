import { z } from "zod";
import { schedule } from "./outbox";
import { Store } from "./store";
import { runId, stamp, room, getRun, begin, week, minute } from "./domain";
export const reading = z.strictObject({
  schema_version: z.literal(1),
  run_id: runId,
  event_id: z.string().regex(/^[a-zA-Z0-9._:+-]{1,160}$/),
  device_id: room,
  recorded_at: stamp.refine((t) => Date.parse(t) < begin + week * minute),
  interval_s: z.literal(60),
  power_avg_w: z.number().min(0).max(1e6).nullable(),
  temperature_c: z.number().min(-80).max(90).nullable(),
  humidity_pct: z.number().min(0).max(100).nullable(),
});
type Reading = z.infer<typeof reading>;
const key = (r: Reading) => r.device_id + ":" + Date.parse(r.recorded_at);
const same = (a: Reading, b: Reading) =>
  a.event_id === b.event_id &&
  key(a) === key(b) &&
  a.power_avg_w === b.power_avg_w &&
  a.temperature_c === b.temperature_c &&
  a.humidity_pct === b.humidity_pct;
export async function ingest(db: Store, body: unknown) {
  const batch = z.array(z.unknown()).min(1).max(1000).parse(body);
  return db.tx(async (q) => {
    const items: {
      status: "accepted" | "duplicates" | "conflicts" | "invalid";
      reason?: string;
    }[] = [];
    const groups = new Map<string, Map<number, Reading>>();
    for (const [i, raw] of batch.entries()) {
      const result = reading.safeParse(raw);
      if (!result.success) {
        const issue = result.error.issues[0];
        items[i] = {
          status: "invalid",
          reason: "Valor inválido em " + (issue.path.join(".") || "evento"),
        };
        continue;
      }
      const id = result.data.run_id;
      if (!groups.has(id)) groups.set(id, new Map());
      groups.get(id)!.set(i, result.data);
    }
    for (const id of [...groups.keys()].sort()) {
      const group = groups.get(id)!;
      const r = await getRun(q, id, true).catch((e) => {
        if (e.status !== 404) throw e;
      });
      if (!r) {
        for (const i of group.keys())
          items[i] = { status: "invalid", reason: "Execução desconhecida" };
        continue;
      }
      const candidates = [...group.values()];
      const prior = await q<Reading>(
        `SELECT DISTINCT e.event_id,e.device_id,e.recorded_at,e.power_avg_w::float8,e.temperature_c::float8,e.humidity_pct::float8
   FROM readings e WHERE e.run_id=$1 AND (e.event_id IN (SELECT v->>'event_id' FROM jsonb_array_elements($2::jsonb) v)
   OR e.recorded_at IN (SELECT (v->>'recorded_at')::timestamptz FROM jsonb_array_elements($2::jsonb) v))`,
        [id, JSON.stringify(candidates)],
      );
      const byId = new Map(prior.map((p) => [p.event_id, p])),
        byTime = new Map(prior.map((p) => [key(p), p]));
      const fresh: Reading[] = [];
      let copies = 0;
      for (const [i, row] of group) {
        const existing = byId.get(row.event_id) ?? byTime.get(key(row));
        if (existing) {
          if (same(existing, row)) {
            items[i] = { status: "duplicates" };
            copies++;
          } else
            items[i] = {
              status: "conflicts",
              reason: "ID ou minuto ocupado com conteúdo diferente",
            };
        } else {
          byId.set(row.event_id, row);
          byTime.set(key(row), row);
          fresh.push(row);
          items[i] = { status: "accepted" };
        }
      }
      if (fresh.length)
        await q(
          `INSERT INTO readings(run_id,event_id,device_id,recorded_at,interval_s,power_avg_w,temperature_c,humidity_pct)
   SELECT run_id,event_id,device_id,recorded_at,interval_s,power_avg_w,temperature_c,humidity_pct FROM jsonb_populate_recordset(NULL::readings,$1::jsonb)`,
          [JSON.stringify(fresh)],
        );
      await q(
        "UPDATE runs SET accepted=accepted+$2,duplicates=duplicates+$3 WHERE id=$1",
        [id, fresh.length, copies],
      );
      if (!r.loading && fresh.length) await schedule(q, r);
    }
    const result = {
      accepted: 0,
      duplicates: 0,
      conflicts: 0,
      invalid: 0,
      items,
    };
    for (const [i, item] of items.entries()) {
      result[item.status]++;
      if (item.reason)
        await q("INSERT INTO rejections(run_id,item,reason) VALUES($1,$2,$3)", [
          runId.safeParse((batch[i] as Reading)?.run_id).data ?? null,
          i,
          item.reason,
        ]);
    }
    return result;
  });
}
