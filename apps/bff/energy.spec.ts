import { summarize } from "./energy";

test("120 minutos a 1500 W, inclusive com reenvio do último evento", () => {
  const events = Array.from({ length: 120 }, (_, i) => ({
    event_id: "demo:A:" + i,
    power_avg_w: 1500,
    interval_s: 60,
    rate: "0.90",
  }));
  for (const rows of [events, [...events, events[119]]]) {
    expect(summarize(rows)).toEqual({ kwh: 3, cost: 2.7, valid: 120 });
  }
});
