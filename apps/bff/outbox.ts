import { randomUUID } from "node:crypto";
import { getRun, reconcile, Run } from "./domain";
import { Query, Store } from "./store";
import { context, propagation } from "@opentelemetry/api";
export async function schedule(q: Query, r: Run) {
  if (!process.env.AMQP_URL) return reconcile(q, r);
  const headers: Record<string, string> = {};
  propagation.inject(context.active(), headers);
  await q("INSERT INTO outbox(id,run_id,traceparent) VALUES($1,$2,$3)", [
    randomUUID(),
    r.id,
    headers.traceparent ?? null,
  ]);
}
export async function processEvent(db: Store, id: string) {
  return db.tx(async (q) => {
    const [job] = await q<{ run_id: string }>(
      "SELECT run_id FROM outbox WHERE id=$1",
      [id],
    );
    if (!job) throw Error("Evento não localizado");
    const r = await getRun(q, job.run_id, true);
    const claimed = await q(
      "INSERT INTO processed_events(consumer,event_id) VALUES('alerts',$1) ON CONFLICT DO NOTHING RETURNING event_id",
      [id],
    );
    if (!claimed.length) return "duplicate";
    await reconcile(q, r);
    return "processed";
  });
}
