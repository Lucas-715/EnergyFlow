import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";
import pg from "pg";
import amqp from "amqplib";
import mqtt from "mqtt";
const { TEST_DATABASE_URL, AMQP_URL, MQTT_URL, MQTT_USER, MQTT_PASSWORD } =
  process.env;
if (!TEST_DATABASE_URL || !AMQP_URL || !MQTT_URL)
  throw Error("Use banco e brokers isolados de teste");
const db = new pg.Pool({ connectionString: TEST_DATABASE_URL });
const receipt = new Set();
const sink = createServer((req, res) => {
  req.resume();
  req.on("end", () => {
    receipt.add(req.url);
    res.end();
  });
});
sink.listen(14318, "127.0.0.1");
const env = {
  ...process.env,
  PORT: "3499",
  DATABASE_URL: TEST_DATABASE_URL,
  INGEST_TOKEN: randomBytes(24).toString("hex"),
  FLOW_LOCAL: "1",
  FLOW_OTEL: "1",
  FLOW_DELAY_MS: "250",
  OTEL_EXPORTER_OTLP_ENDPOINT: "http://127.0.0.1:14318",
  OTEL_BSP_SCHEDULE_DELAY: "500",
  NODE_ENV: "test",
};
let output = "";
const children = [];
async function launch(file, ready) {
  const proc = spawn(process.execPath, ["dist/apps/bff/" + file + ".js"], {
    env,
    stdio: ["ignore", "pipe", "inherit"],
  });
  children.push(proc);
  let data = "";
  proc.stdout.on("data", (v) => {
    data += v;
    output += v;
  });
  await until(() => {
    if (proc.exitCode !== null) throw Error(file + " parou");
    return data.includes(ready);
  }, ready);
  return proc;
}
async function until(test, label) {
  const end = Date.now() + 60000;
  while (Date.now() < end) {
    if (await test()) return;
    await delay(150);
  }
  throw Error("Tempo excedido em " + label);
}
let connection, client;
try {
  await launch("main", "FLOW_READY");
  const worker = await launch("worker", "MQTT_READY");
  connection = await amqp.connect(AMQP_URL);
  const ch = await connection.createConfirmChannel();
  const result = await fetch("http://127.0.0.1:3499/api/v1/demo/runs", {
    method: "POST",
    headers: { "x-demo-role": "operator", "Content-Type": "application/json" },
    body: '{"scenario":"empty"}',
  });
  assert.equal(result.status, 201);
  const { id } = await result.json();
  client = await mqtt.connectAsync(MQTT_URL, {
    username: MQTT_USER,
    password: MQTT_PASSWORD,
  });
  const row = {
    event_id: "mqtt-1",
    device_id: "B",
    run_id: id,
    recorded_at: "2027-01-05T21:00:00Z",
    schema_version: 1,
    interval_s: 60,
    power_avg_w: 1500,
    temperature_c: null,
    humidity_pct: null,
  };
  await client.publishAsync(
    "campus/demo/devices/B/readings",
    JSON.stringify(row),
    { qos: 1 },
  );
  await until(
    async () =>
      (
        await db.query(
          "SELECT * FROM outbox JOIN processed_events ON id=event_id WHERE run_id=$1",
          [id],
        )
      ).rowCount === 2,
    "processamento",
  );
  const {
    rows: [job],
  } = await db.query(
    "SELECT * FROM outbox WHERE run_id=$1 ORDER BY created_at DESC",
    [id],
  );
  assert.ok(job.traceparent);
  const trace = job.traceparent.split("-")[1];
  await until(() => output.split(trace).length >= 3, "correlação");
  worker.kill();
  await once(worker, "exit");
  ch.sendToQueue("energyflow.alerts", Buffer.from(JSON.stringify(job)), {
    persistent: true,
  });
  ch.sendToQueue("energyflow.alerts", Buffer.from("{}"), { persistent: true });
  await ch.waitForConfirms();
  await launch("worker", "WORKER_READY");
  await until(() => output.includes("duplicate " + job.id), "reentrega");
  await until(
    async () =>
      (await ch.checkQueue("energyflow.alerts.review")).messageCount > 0,
    "revisão",
  );
  assert.equal(
    (
      await db.query("SELECT * FROM processed_events WHERE event_id=$1", [
        job.id,
      ])
    ).rowCount,
    1,
  );
  assert.equal(
    (await db.query("SELECT * FROM readings WHERE run_id=$1", [id])).rowCount,
    1,
  );
  await until(
    () => receipt.has("/v1/traces") && receipt.has("/v1/metrics"),
    "OTLP",
  );
  console.log(
    output
      .split("\n")
      .filter((l) => l.includes(trace))
      .join("\n"),
  );
  console.log("MQTT, reinício, duplicação, fila de revisão e envio OTLP OK");
} finally {
  for (const p of children) if (p.exitCode === null) p.kill();
  client?.end(true);
  await connection?.close();
  await db.end();
  sink.close();
}
