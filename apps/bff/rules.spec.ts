import { evaluate, Point, defaults } from "./rules";
const rows = (n: number, w: number | null = 1500) =>
  Array.from(
    { length: n },
    (_, i) =>
      ({
        at: Date.UTC(2027, 0, 5, 21, 0) + i * 60000,
        power_avg_w: w,
        temperature_c: null,
        humidity_pct: null,
        rate: "0.9",
        event_id: w === null ? "" : "id" + i,
        interval_s: 60,
        ...defaults,
      }) as Point,
  );
test("14/15, igualdade, exceção, interrupção e fim", () => {
  expect(evaluate(rows(14))).toHaveLength(0);
  expect(evaluate(rows(15, 300))).toHaveLength(0);
  expect(evaluate(rows(15).map((p) => ({ ...p, open: true })))).toHaveLength(0);
  const a = rows(18);
  a[2].power_avg_w = null;
  expect(evaluate(a)[0].start).toBe(a[3].at);
  const b = rows(121);
  b[120].power_avg_w = 0;
  expect(evaluate(b)[0]).toMatchObject({
    start: b[0].at,
    trigger: b[15].at,
    end: b[120].at,
    kwh: 3,
    cost: 2.7,
  });
});
test("4/5, comunicação interrompida e retomada", () => {
  expect(evaluate(rows(4, null))).toEqual([]);
  const a = rows(10, null);
  a.push(rows(11, 0)[10]);
  expect(evaluate(a)).toMatchObject([
    { kind: "offline", minutes: 10, end: a[10].at },
  ]);
});
test("mediana de quatro dias anteriores no mesmo minuto local", () => {
  const history = (n: number, power: number, w: number) =>
    Array.from({ length: n + 1 }, (_, d) =>
      rows(15, d < n ? power : w).map((p) => ({
        ...p,
        at: p.at + d * 86400000,
        open: true,
      })),
    ).flat();
  for (const a of [
    history(3, 100, 131),
    history(4, 0, 131),
    history(4, 100, 130),
  ])
    expect(evaluate(a)).toEqual([]);
  expect(evaluate(history(4, 100, 131))).toMatchObject([
    { kind: "atypical", minutes: 15 },
  ]);
});
