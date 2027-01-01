import { BadRequestException, NotFoundException } from "@nestjs/common";
import { z } from "zod";
import { Query } from "./store";
import { defaults, Point, evaluate } from "./rules";
export const begin = Date.UTC(2027, 0, 4, 3),
  minute = 60000,
  week = 10080;
export const iso = (n: number) => new Date(n).toISOString();
export const room = z.enum(["A", "B", "C"]);
export const runId = z.string().regex(/^[a-zA-Z0-9_-]{1,60}$/);
export const stamp = z.iso
  .datetime({ offset: true })
  .refine(
    (v) =>
      Date.parse(v) % minute === 0 &&
      Date.parse(v) >= begin &&
      Date.parse(v) <= begin + week * minute,
    "Minuto fora da semana",
  );
const slots = z
  .array(z.tuple([z.int().min(0).max(1439), z.int().min(1).max(1440)]))
  .max(24)
  .refine(
    (a) =>
      a.every(([start, end], i) => start < end && (!i || a[i - 1][1] <= start)),
    "Horários inválidos ou sobrepostos",
  );
export const config = z.strictObject({
  zone: z.enum(["America/Fortaleza", "America/Sao_Paulo", "UTC"]),
  days: z.array(slots).length(7),
  exceptions: z.record(z.iso.date(), slots),
  watts: z.number().min(0).max(100000),
  duration: z.int().min(1).max(1440),
  gap: z.int().min(1).max(1440),
  percent: z.number().min(100).max(1000),
});
export const initial = {
  zone: "America/Fortaleza",
  days: Array(7).fill([[480, 1080]]),
  exceptions: {},
  watts: defaults.watts,
  duration: defaults.duration,
  gap: defaults.gap,
  percent: defaults.percent,
};
export type Run = {
  id: string;
  seed: number;
  scenario: string;
  observed: number;
  speed: number;
  loading: boolean;
  fault: boolean;
  duplicates: number;
  accepted: number;
};
export async function getRun(q: Query, id: string, lock = false) {
  const [r] = await q<Run>(
    "SELECT * FROM runs WHERE id=$1" + (lock ? " FOR UPDATE" : ""),
    [runId.parse(id)],
  );
  if (!r) throw new NotFoundException("Execução desconhecida");
  return r;
}
export const windowSchema = z
  .object({
    run_id: runId,
    from: stamp,
    to: stamp,
    building: z.literal("Bloco 1").optional(),
  })
  .refine(
    (d) => Date.parse(d.from) < Date.parse(d.to),
    "Início deve anteceder o fim",
  );
export async function points(
  q: Query,
  r: Run,
  from = begin,
  to = begin + week * minute,
  filter?: string,
) {
  const until = Math.min(to, begin + r.observed * minute);
  const result: Record<string, Point[]> = { A: [], B: [], C: [] };
  if (until <= from) return result;
  const settings = await q<{
    room: string;
    since: Date;
    config: z.infer<typeof config>;
    rate: string;
  }>(
    `SELECT room,since,config,rate FROM schedules JOIN tariffs USING(run_id,room,since) WHERE run_id=$1 ORDER BY since DESC`,
    [r.id],
  );
  const rows = await q<Point & { room: string }>(
    `SELECT d.room, (extract(epoch from m)*1000)::float8 AS at,
 coalesce(e.event_id,'') event_id,60 interval_s,e.power_avg_w::float8,e.temperature_c::float8,e.humidity_pct::float8
 FROM devices d CROSS JOIN generate_series($2::timestamptz,$3::timestamptz - interval '1 minute',interval '1 minute') m
 LEFT JOIN readings e ON e.run_id=$1 AND e.device_id=d.id AND e.recorded_at=m
 WHERE ($4::text IS NULL OR d.room=$4) ORDER BY m`,
    [r.id, iso(from), iso(until), filter ?? null],
  );
  for (const row of rows) {
    const entry = settings.find(
      (x) => x.room === row.room && +new Date(x.since) <= row.at,
    );
    if (!entry) throw new BadRequestException("Sem calendário vigente");
    const { zone, days, exceptions, ...limits } = entry.config;
    const date = new Date(row.at - (zone === "UTC" ? 0 : 180 * minute));
    const m = date.getUTCHours() * 60 + date.getUTCMinutes();
    const ranges =
      exceptions[date.toISOString().slice(0, 10)] ?? days[date.getUTCDay()];
    const open = ranges.some(([a, b]) => m >= a && m < b);
    result[row.room].push({ ...row, rate: entry.rate, open, ...limits });
  }
  return result;
}
export async function reconcile(q: Query, r: Run) {
  const all = await points(q, r);
  const ids: number[] = [];
  for (const [room, series] of Object.entries(all)) {
    for (const e of evaluate(series)) {
      const [item] = await q<{ id: number }>(
        `INSERT INTO alerts(run_id,room,kind,started,evidence) VALUES($1,$2,$3,$4,$5)
    ON CONFLICT(run_id,room,kind,started) DO UPDATE SET evidence=excluded.evidence,current_record=true,
    version=alerts.version+CASE WHEN alerts.evidence<>excluded.evidence OR NOT alerts.current_record THEN 1 ELSE 0 END RETURNING id`,
        [r.id, room, e.kind, iso(e.start), JSON.stringify(e)],
      );
      ids.push(item.id);
    }
  }
  await q(
    "UPDATE alerts SET current_record=false,version=version+1 WHERE run_id=$1 AND current_record AND NOT(id=ANY($2::int[]))",
    [r.id, "{" + ids.join(",") + "}"],
  );
}
