import { Query } from "./store";
import { Point, Episode } from "./rules";
import {
  getRun,
  points,
  windowSchema,
  room,
  iso,
  minute,
  begin,
  week,
} from "./domain";
import { summarize } from "./energy";
import { z } from "zod";
function stats(rows: Point[]) {
  const sum = summarize(rows);
  return {
    ...sum,
    expected: rows.length,
    coverage: rows.length ? sum.valid / rows.length : null,
    temperatureValid: rows.filter((p) => p.temperature_c !== null).length,
    humidityValid: rows.filter((p) => p.humidity_pct !== null).length,
  };
}
export function aggregate(rows: Point[], size: number) {
  const result = [];
  for (let i = 0; i < rows.length; i += size) {
    const slice = rows.slice(i, i + size);
    function avg(field: "temperature_c" | "humidity_pct" | "power_avg_w") {
      const values = slice.map((p) => p[field]).filter((v) => v !== null);
      return values.length
        ? values.reduce((a, b) => a + b, 0) / values.length
        : null;
    }
    const p = rows[i];
    result.push({
      at: p.at,
      open: p.open,
      rate: p.rate,
      ...(size > 1
        ? { rates: [...new Set(slice.map((row) => row.rate))] }
        : {}),
      power_avg_w: avg("power_avg_w"),
      temperature_c: avg("temperature_c"),
      humidity_pct: avg("humidity_pct"),
      ...stats(slice),
    });
  }
  return result;
}
export const alertSQL = `SELECT a.id,a.room,a.kind,a.evidence,a.state,a.version,a.run_id,a.current_record,
 coalesce((SELECT json_agg(h ORDER BY h.id) FROM alert_history h WHERE h.alert_id=a.id),'[]') history FROM alerts a`;
export async function overview(q: Query, params: unknown) {
  const { run_id, from, to } = windowSchema.parse(params);
  const run = await getRun(q, run_id);
  const all = await points(q, run, Date.parse(from), Date.parse(to));
  const alerts = await q<{ evidence: Episode; room: string }>(
    alertSQL +
      ` WHERE run_id=$1 AND current_record AND started<$2::timestamptz AND coalesce((evidence->>'end')::bigint,$4::bigint)>$3::bigint ORDER BY kind,started`,
    [run_id, to, Date.parse(from), begin + run.observed * minute],
  );
  const rooms = Object.entries(all).map(([id, rows]) => {
    const last = rows.findLast((p) => p.event_id);
    const summary = stats(rows);
    return {
      id,
      ...summary,
      last: last?.at ?? null,
      power: last?.power_avg_w ?? null,
      rates: [...new Set(rows.map((r) => r.rate))],
      status: !summary.expected
        ? "future"
        : !summary.valid
          ? "absent"
          : summary.valid < summary.expected
            ? "partial"
            : "complete",
      alerts: alerts.filter((a) => a.room === id).length,
      timeline: rows.map((p) => [p.at, p.power_avg_w, p.open ? 1 : 0]),
    };
  });
  return { run, rooms, alerts, from, to, updated: Date.now() };
}
export async function series(q: Query, id: string, params: unknown) {
  const { run_id, from, to } = windowSchema.parse(params);
  const { resolution, format } = z
    .object({
      resolution: z.enum(["minute", "hour"]).default("minute"),
      format: z.enum(["csv", "json"]).default("json"),
    })
    .parse(params);
  const run = await getRun(q, run_id);
  const rows = (
    await points(q, run, Date.parse(from), Date.parse(to), room.parse(id))
  )[id];
  const samples = aggregate(rows, resolution === "hour" ? 60 : 1);
  if (format === "csv")
    return [
      "inicio_utc;potencia_W;temperatura_C;umidade_pct;kWh;BRL;validos;esperados",
      ...samples.map((p) =>
        [
          iso(p.at),
          p.power_avg_w,
          p.temperature_c,
          p.humidity_pct,
          p.kwh,
          p.cost,
          p.valid,
          p.expected,
        ].join(";"),
      ),
    ].join("\r\n");
  return { ...stats(rows), from, to, resolution, points: samples };
}
export async function list(q: Query, params: unknown) {
  const a = z
    .object({
      run_id: z.string(),
      room: room.optional(),
      kind: z.enum(["offline", "extra", "atypical"]).optional(),
      state: z.enum(["open", "ack", "closed"]).optional(),
      page: z.coerce.number().int().min(1).max(9999).default(1),
      size: z.coerce.number().int().min(1).max(100).default(10),
      from: z.string().optional(),
      to: z.string().optional(),
      archived: z.literal("1").optional(),
    })
    .parse(params);
  const r = await getRun(q, a.run_id);
  const w = windowSchema.parse({
    run_id: r.id,
    from: a.from ?? iso(begin),
    to: a.to ?? iso(begin + week * minute),
  });
  const where = ` WHERE run_id=$1 AND ($2::text IS NULL OR room=$2) AND ($3::text IS NULL OR kind=$3) AND ($4::text IS NULL OR state=$4) AND current_record=$5 AND started<$6 AND coalesce((evidence->>'end')::bigint,$8::bigint)>$7::bigint`;
  const args = [
    r.id,
    a.room ?? null,
    a.kind ?? null,
    a.state ?? null,
    !a.archived,
    w.to,
    Date.parse(w.from),
    begin + r.observed * minute,
  ];
  const [count] = await q(
    "SELECT count(*)::int total FROM alerts" + where,
    args,
  );
  const items = await q(
    alertSQL + where + " ORDER BY started DESC,id LIMIT $9 OFFSET $10",
    [...args, a.size, (a.page - 1) * a.size],
  );
  return { ...count, items, page: a.page };
}
