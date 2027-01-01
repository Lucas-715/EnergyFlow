import type { operations } from "./generated";
export type Role = "operator" | "reader";
type Summary =
  operations["Api_summary"]["responses"][200]["content"]["application/json"];
export type Run = Summary["run"];
export type Alert = Summary["alerts"][number];
export type Sample = [number, number | null, number];
export type Room = Omit<Summary["rooms"][number], "timeline"> & {
  timeline: Sample[];
};
export type Overview = Omit<Summary, "rooms"> & { rooms: Room[] };
export type Series =
  operations["Api_chart"]["responses"][200]["content"]["application/json"];
export type Setting =
  operations["Api_settings"]["responses"][200]["content"]["application/json"][number];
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
