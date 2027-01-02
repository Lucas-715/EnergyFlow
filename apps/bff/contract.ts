import { OpenAPIObject } from "@nestjs/swagger";
import { z } from "zod";
import { config, room } from "./domain";
const n = z.number(),
  s = z.string(),
  nullable = n.nullable(),
  yes = z.boolean();
const run = z.object({
  id: s,
  seed: n,
  scenario: s,
  observed: n,
  speed: n,
  fault: yes,
  duplicates: n,
  accepted: n,
  created_at: s,
});
const stats = z.object({
  valid: n,
  expected: n,
  coverage: nullable,
  kwh: nullable,
  cost: nullable,
  temperatureValid: n,
  humidityValid: n,
});
const card = stats.extend({
  id: room,
  last: nullable,
  power: nullable,
  rates: z.array(s),
  alerts: n,
  timeline: z.array(z.array(nullable)),
});
const state = z.enum(["open", "ack", "closed"]);
const alert = z.object({
  id: n,
  room,
  kind: z.enum(["extra", "offline", "atypical"]),
  state,
  version: n,
  evidence: z.object({
    start: n,
    end: nullable,
    minutes: n,
    trigger: n,
    kwh: nullable,
    cost: nullable,
  }),
  history: z.array(z.object({ actor: s, reason: s, state, created_at: s })),
});
const batch = z.object({
  accepted: n,
  duplicates: n,
  conflicts: n,
  invalid: n,
  items: z.array(z.object({ status: s, reason: s.optional() })),
});
const responses: Record<string, z.ZodType> = {
  health: z.object({ ready: yes, local: yes, issuer: s, simulated: yes }),
  session: z.object({ role: s, local: yes }),
  batch,
  retry: batch,
  summary: z.object({
    run,
    rooms: z.array(card),
    alerts: z.array(alert),
    updated: n,
  }),
  rooms: z.array(z.object({ id: room, building: s, zone: s })),
  chart: stats.extend({
    points: z.array(
      stats.extend({
        at: n,
        power_avg_w: nullable,
        temperature_c: nullable,
        humidity_pct: nullable,
        open: yes,
        rate: s,
        rates: z.array(s).optional(),
      }),
    ),
  }),
  alerts: z.object({ items: z.array(alert), total: n, page: n }),
  runs: z.array(run),
  create: run,
  clock: run,
  settings: z.array(z.object({ rate: s, config, since: s })),
  update: alert.omit({ history: true }),
  save: z.object({ run_id: s, rate: n, config, since: s }),
};
const query: Record<string, string[]> = {
  summary: ["run_id", "from", "to", "building?"],
  chart: ["run_id", "from", "to", "resolution?", "format?"],
  alerts: [
    "run_id",
    "from?",
    "to?",
    "room?",
    "kind?",
    "state?",
    "size?",
    "page?",
    "archived?",
  ],
  settings: ["run_id"],
};
export function describeAPI(doc: OpenAPIObject) {
  for (const path of Object.values(doc.paths))
    for (const op of [path.get, path.post, path.patch]) {
      if (!op) continue;
      const key = op.operationId!.replace("Api_", "");
      if (key !== "health") op.security = [{ bearer: [] }];
      if (query[key])
        op.parameters = [
          ...(op.parameters ?? []).filter((p) => "in" in p && p.in !== "query"),
          ...query[key].map((v) => ({
            in: "query" as const,
            name: v.replace("?", ""),
            required: !v.endsWith("?"),
            schema: { type: "string" },
          })),
        ];
      const schema = JSON.parse(
        JSON.stringify(
          z.toJSONSchema(responses[key], { target: "openapi-3.0" }),
        ),
      );
      op.responses = {
        [op === path.post ? "201" : "200"]: {
          description: "Operação concluída",
          content: { "application/json": { schema } },
        },
        400: { description: "Dados inválidos" },
        401: { description: "Sessão inválida" },
        403: { description: "Acesso negado" },
        409: { description: "Conflito de versão ou vigência" },
      };
    }
  return doc;
}
