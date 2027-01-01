import Decimal from "decimal.js";

type Sample = {
  event_id: string;
  power_avg_w: number | null;
  interval_s: number;
  rate: string;
};

export function summarize(rows: Sample[]) {
  const seen = new Set<string>();
  let wattSeconds = new Decimal(0),
    weighted = new Decimal(0);
  for (const row of rows) {
    if (row.power_avg_w === null || seen.has(row.event_id)) continue;
    seen.add(row.event_id);
    const value = new Decimal(row.power_avg_w).mul(row.interval_s);
    wattSeconds = wattSeconds.plus(value);
    weighted = weighted.plus(value.mul(row.rate));
  }
  return {
    kwh: seen.size ? wattSeconds.div(3600000).toNumber() : null,
    cost: seen.size ? weighted.div(3600000).toNumber() : null,
    valid: seen.size,
  };
}
