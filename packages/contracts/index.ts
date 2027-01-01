export type Role = "operator" | "reader";
export type Run = {
  id: string;
  seed: number;
  scenario: string;
  observed: number;
  speed: number;
  fault: boolean;
  duplicates: number;
  accepted: number;
  created_at: string;
};
export type Stats = {
  valid: number;
  expected: number;
  coverage: number | null;
  kwh: number | null;
  cost: number | null;
  temperatureValid: number;
  humidityValid: number;
};
export type Sample = [number, number | null, number];
export type Room = Stats & {
  id: string;
  last: number | null;
  power: number | null;
  rates: string[];
  alerts: number;
  timeline: Sample[];
};
export type Alert = {
  id: number;
  kind: "extra" | "offline" | "atypical";
  room: string;
  state: "open" | "ack" | "closed";
  version: number;
  evidence: {
    start: number;
    end: number | null;
    minutes: number;
    trigger: number;
    kwh: number | null;
    cost: number | null;
  };
  history: {
    actor: string;
    reason: string;
    state: Alert["state"];
    created_at: string;
  }[];
};
export type Overview = {
  run: Run;
  rooms: Room[];
  alerts: Alert[];
  updated: number;
};
export type Series = Stats & {
  points: (Stats & {
    at: number;
    power_avg_w: number | null;
    temperature_c: number | null;
    humidity_pct: number | null;
    open: boolean;
    rate: string;
  })[];
};
export type Calendar = {
  watts: number;
  duration: number;
  gap: number;
  percent: number;
  zone: string;
  days: number[][][];
  exceptions: Record<string, number[][]>;
};
export type Setting = { rate: string; config: Calendar; since: string };
let bearer: string | undefined;
export function setBearer(value: string) {
  bearer = value;
}
export async function api<T>(
  path: string,
  role: Role,
  signal?: AbortSignal,
  body?: unknown,
  method = "POST",
): Promise<T> {
  const res = await fetch("/api/v1/" + path, {
    method: body ? method : "GET",
    headers: {
      ...(bearer
        ? { authorization: "Bearer " + bearer }
        : { "x-demo-role": role }),
      ...(body ? { "content-type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal,
  });
  if (!res.ok)
    throw Error(
      res.status === 403
        ? "Seu perfil permite apenas consulta."
        : (await res.json().catch(() => null))?.message ||
            "Não foi possível consultar os dados.",
    );
  return path.includes("format=csv") ? (res.text() as Promise<T>) : res.json();
}
