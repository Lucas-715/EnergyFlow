import { lag, measure } from "./telemetry";
import { connect as amqp } from "amqplib";
import { connect as mqtt } from "mqtt";
import { connect } from "./store";
import { processEvent } from "./outbox";
import { context, propagation } from "@opentelemetry/api";
import { setTimeout as wait } from "node:timers/promises";
import { z } from "zod";
const queue = "energyflow.alerts";
async function start() {
  if (!process.env.AMQP_URL || !process.env.DATABASE_URL)
    throw Error("Configure AMQP_URL e DATABASE_URL");
  const db = await connect();
  const broker = await amqp(process.env.AMQP_URL);
  const pub = await broker.createConfirmChannel(),
    sub = await broker.createConfirmChannel();
  const review = queue + ".review";
  for (const name of [queue, review])
    await pub.assertQueue(name, { durable: true });
  await sub.prefetch(1);
  await sub.consume(queue, async (msg) => {
    if (!msg) return;
    const attempts = Number(msg.properties.headers?.attempt ?? 0);
    try {
      const event = z
        .object({
          id: z.uuid(),
          created_at: z.string(),
          traceparent: z.string().nullable(),
        })
        .parse(JSON.parse(msg.content.toString()));
      lag.record(Math.max(0, Date.now() - Date.parse(event.created_at)));
      const parent = propagation.extract(context.active(), {
        traceparent: event.traceparent ?? "",
      });
      const status = await measure(
        "alerts.consume",
        async () => {
          const delay = Math.min(3000, Number(process.env.FLOW_DELAY_MS || 0));
          if (delay > 0) await wait(delay);
          return processEvent(db, event.id);
        },
        parent,
      );
      console.log("alerts", status, event.id);
    } catch {
      sub.sendToQueue(attempts < 2 ? queue : review, msg.content, {
        persistent: true,
        headers: { attempt: attempts + 1 },
      });
      await sub.waitForConfirms();
    }
    sub.ack(msg);
  });
  if (process.env.MQTT_URL) {
    const client = mqtt(process.env.MQTT_URL, {
      username: process.env.MQTT_USER,
      password: process.env.MQTT_PASSWORD,
      clientId: "energyflow-adapter",
      clean: false,
    });
    client.on("connect", () => {
      client.subscribe("campus/demo/devices/+/readings", { qos: 1 }, () =>
        console.log("MQTT_READY"),
      );
    });
    client.on("error", () => console.error("MQTT indisponível"));
    client.on("message", async (topic, data) => {
      try {
        if (data.length > 2048) throw Error();
        const row = JSON.parse(data.toString());
        if (topic.split("/")[3] !== row.device_id) throw Error();
        const response = await fetch(
          "http://127.0.0.1:" +
            (process.env.PORT || 3100) +
            "/api/v1/readings/batch",
          {
            method: "POST",
            headers: {
              authorization: "Bearer " + process.env.INGEST_TOKEN,
              "content-type": "application/json",
            },
            body: JSON.stringify([row]),
            signal: AbortSignal.timeout(15000),
          },
        );
        if (!response.ok) throw Error();
        const result = await response.json();
        if (result.invalid || result.conflicts) throw Error();
        console.log("MQTT entregue");
      } catch {
        console.error("MQTT rejeitado ou entrega indisponível");
      }
    });
  }
  console.log("WORKER_READY");
  while (true) {
    const rows = await db.query<{ id: string }>(
      "SELECT id,created_at,traceparent FROM outbox WHERE published_at IS NULL ORDER BY created_at LIMIT 20",
    );
    for (const row of rows) {
      pub.sendToQueue(queue, Buffer.from(JSON.stringify(row)), {
        persistent: true,
        messageId: row.id,
      });
      await pub.waitForConfirms();
      await db.query("UPDATE outbox SET published_at=now() WHERE id=$1", [
        row.id,
      ]);
    }
    if (!rows.length) await wait(400);
  }
}
start().catch((e) => {
  console.error("Processador interrompido", e.code ?? e.name);
  process.exit(1);
});
