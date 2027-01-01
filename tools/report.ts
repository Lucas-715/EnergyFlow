import { readFileSync } from "node:fs";
import { summarize } from "../apps/bff/energy";
import { z } from "zod";
const input = z.object({
  day: z.iso.date(),
  device_id: z.enum(["A", "B", "C"]),
  run_id: z.string(),
  rows: z.array(
    z.object({
      event_id: z.string(),
      recorded_at: z.iso.datetime(),
      power_avg_w: z.number().nonnegative().nullable(),
      interval_s: z.literal(60),
      rate: z.string().regex(/^\d+(\.\d+)?$/),
      run_id: z.string(),
      device_id: z.string(),
    }),
  ),
});
export async function handler(event: unknown) {
  const { day, device_id, run_id, rows } = input.parse(event);
  const start = Date.parse(day + "T00:00:00-03:00");
  const filtered = rows.filter(
    (r) =>
      r.run_id === run_id &&
      r.device_id === device_id &&
      Date.parse(r.recorded_at) >= start &&
      Date.parse(r.recorded_at) < start + 86400000,
  );
  return { day, device_id, run_id, ...summarize(filtered) };
}
if (require.main === module)
  handler(JSON.parse(readFileSync(process.argv[2], "utf8"))).then(console.log);
