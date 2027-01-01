import { summarize } from "./energy";
export const defaults = {
  open: false,
  watts: 300,
  duration: 15,
  gap: 5,
  percent: 130,
};
export type Point = typeof defaults & {
  at: number;
  event_id: string;
  power_avg_w: number | null;
  temperature_c: number | null;
  humidity_pct: number | null;
  interval_s: number;
  rate: string;
};
export type Kind = "offline" | "extra" | "atypical";
export type Episode = ReturnType<typeof summarize> & {
  start: number;
  trigger: number;
  end: number | null;
  kind: Kind;
  minutes: number;
};

export function evaluate(points: Point[]) {
  const episodes: Episode[] = [];
  const past = new Map<number, number[]>();
  const active: Record<Kind, { samples: Point[]; trigger?: number }> = {
    offline: { samples: [] },
    extra: { samples: [] },
    atypical: { samples: [] },
  };
  function finish(kind: Kind, end: number | null) {
    const { samples, trigger } = active[kind];
    if (trigger !== undefined)
      episodes.push({
        kind,
        start: samples[0].at,
        trigger,
        end,
        minutes: samples.length,
        ...summarize(samples),
      });
    if (samples.length) active[kind] = { samples: [] };
  }
  function step(kind: Kind, p: Point, match: boolean, n: number) {
    if (!match) return finish(kind, p.at);
    const a = active[kind];
    a.samples.push(p);
    if (a.samples.length >= n) a.trigger ??= p.at + 60000;
  }
  for (const p of points) {
    const w = p.power_avg_w;
    const key = p.at % 86400000;
    const list = past.get(key) ?? [];
    let median = 0;
    if (list.length >= 4) {
      const sorted = [...list].sort((a, b) => a - b);
      median =
        (sorted[Math.floor((list.length - 1) / 2)] +
          sorted[Math.floor(list.length / 2)]) /
        2;
    }
    step("offline", p, !p.event_id, p.gap);
    step("extra", p, !p.open && w !== null && w > p.watts, p.duration);
    step(
      "atypical",
      p,
      median > 0 && w !== null && w * 100 > median * p.percent,
      p.duration,
    );
    if (w !== null) {
      list.push(w);
      past.set(key, list);
    }
  }
  for (const kind of Object.keys(active) as Kind[]) finish(kind, null);
  return episodes;
}
