import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, unlinkSync } from "node:fs";
import { once } from "node:events";
import { PGlite } from "@electric-sql/pglite";
import assert from "node:assert/strict";
mkdirSync(".local", { recursive: true });
const path = mkdtempSync(".local/check-"),
  port = "3436";
const base = "http://127.0.0.1:" + port + "/api/v1/";
const params =
  "run_id=demo-42&from=2027-01-05T03:00:00Z&to=2027-01-06T03:00:00Z";
async function call(route) {
  const res = await fetch(base + route, {
    headers: { "x-demo-role": "reader" },
  });
  assert.equal(res.status, 200);
  return route.includes("format=csv") ? res.text() : res.json();
}
let processRef;
async function boot() {
  const start = performance.now();
  processRef = spawn(process.execPath, ["tools/local.mjs"], {
    env: {
      ...process.env,
      PORT: port,
      FLOW_DB: path,
      DATABASE_URL: "",
      AMQP_URL: "",
      NODE_ENV: "test",
    },
    stdio: ["ignore", "pipe", "inherit"],
  });
  await new Promise((ok, no) => {
    processRef.once("exit", () => no(Error("Falha ao iniciar")));
    processRef.stdout.on("data", (d) => {
      if (String(d).includes("FLOW_READY")) ok();
    });
  });
  console.log("inicialização (ms)", Math.round(performance.now() - start));
}
async function stop() {
  const exit = once(processRef, "exit");
  unlinkSync(".local/server-" + port);
  await exit;
}
try {
  await boot();
  const { run, rooms } = await call("overview?" + params);
  assert.equal(run.accepted, 30230);
  for (const r of rooms) {
    const lines = (
      await call("rooms/" + r.id + "/series?" + params + "&format=csv")
    )
      .trim()
      .split("\n")
      .slice(1);
    const fields = lines.map((l) => l.split(";"));
    assert.equal(fields.length, 1440);
    const valid = fields.filter((l) => l[1] !== "").length;
    const sum = (n) =>
      Number(fields.reduce((s, l) => s + Number(l[n]), 0).toFixed(6));
    assert.deepEqual([valid, sum(4), sum(5)], [r.valid, r.kwh, r.cost]);
    console.log("API = CSV", r.id, r.valid, r.kwh, r.cost);
  }
  const times = [];
  let errors = 0;
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let i = 0; i < 10; i++) {
        const start = performance.now();
        try {
          await call("overview?" + params);
        } catch {
          errors++;
        }
        times.push(performance.now() - start);
      }
    }),
  );
  times.sort((a, b) => a - b);
  console.log("40 requisições, concorrência 4", {
    errors,
    p50: Math.round(times[19]),
    p95: Math.round(times[37]),
    max: Math.round(times[39]),
  });
  assert.equal(errors, 0);
  await stop();
  await boot();
  assert.equal((await call("demo/runs")).length, 1);
  assert.equal((await call("overview?" + params)).run.accepted, 30230);
  // Altera apenas a base descartável desta medição, após validar o reinício.
  const headers = {
    "x-demo-role": "operator",
    "content-type": "application/json",
  };
  const created = await fetch(base + "demo/runs", {
    method: "POST",
    headers,
    body: "{}",
  });
  assert.equal(created.status, 201);
  const { id } = await created.json();
  assert.notEqual(id, "demo-42");
  const adjustedParams = params.replace("demo-42", id);
  const [setting] = await call("settings/B?run_id=" + id);
  const change = await fetch(base + "settings/B", {
    method: "POST",
    headers,
    body: JSON.stringify({
      run_id: id,
      config: setting.config,
      rate: 1.1234,
      since: "2027-01-05T20:30:00Z",
    }),
  });
  assert.equal(change.status, 201);
  const updated = (await call("overview?" + adjustedParams)).rooms.find(
    (r) => r.id === "B",
  );
  assert.equal(updated.kwh, 6);
  assert.equal(updated.cost, 6.23775);
  const hourly = await call(
    "rooms/B/series?" + adjustedParams + "&resolution=hour&format=csv",
  );
  const totals = hourly
    .trim()
    .split("\n")
    .slice(1)
    .map((line) => Number(line.split(";")[5]));
  assert.equal(totals.length, 24);
  assert.equal(totals[17], 1.51755);
  assert.equal(
    Number(totals.reduce((a, b) => a + b, 0).toFixed(6)),
    updated.cost,
  );
  await stop();
  const db = await PGlite.create(path);
  // Reconstrói a vigência no SQL sem usar o cálculo TypeScript do BFF.
  async function byRun(run, expected) {
    const results = await db.query(
      `SELECT device_id, count(*)::int n,
              (sum(power_avg_w * interval_s) / 3600000)::float8 kwh,
              (sum(power_avg_w * interval_s * rate) / 3600000)::float8 cost
       FROM readings e
       JOIN LATERAL (
         SELECT rate FROM tariffs t
         WHERE t.run_id=e.run_id AND t.room=e.device_id AND t.since<=e.recorded_at
         ORDER BY t.since DESC LIMIT 1
       ) applied ON true
       WHERE e.run_id=$1 AND recorded_at >= '2027-01-05 03:00Z'
         AND recorded_at < '2027-01-06 03:00Z'
       GROUP BY device_id ORDER BY device_id`,
      [run],
    );
    assert.deepEqual(
      results.rows,
      expected.map((r) => ({
        device_id: r.id,
        n: r.valid,
        kwh: r.kwh,
        cost: r.cost,
      })),
    );
  }
  await byRun("demo-42", rooms);
  await byRun(
    id,
    rooms.map((r) => (r.id === "B" ? updated : r)),
  );
  await db.close();
  console.log(
    "SQL = API = CSV, reinício idempotente, B após mudança às 17h30 = R$ 6,23775",
  );
} finally {
  if (processRef?.exitCode === null) processRef.kill();
}
