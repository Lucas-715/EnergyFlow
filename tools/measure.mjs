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
  await stop();
  const db = await PGlite.create(path);
  const results = await db.query(
    `select device_id, count(*)::int n, (sum(power_avg_w*interval_s)/3600000)::float8 kwh, (sum(power_avg_w*interval_s*rate)/3600000)::float8 cost from readings e join tariffs t on t.run_id=e.run_id and t.room=e.device_id where e.run_id='demo-42' and recorded_at >= '2027-01-05 03:00Z' and recorded_at < '2027-01-06 03:00Z' group by device_id order by device_id`,
  );
  assert.deepEqual(
    results.rows,
    rooms.map((r) => ({
      device_id: r.id,
      n: r.valid,
      kwh: r.kwh,
      cost: r.cost,
    })),
  );
  await db.close();
  console.log("SQL = API, reinício idempotente");
} finally {
  if (processRef?.exitCode === null) processRef.kill();
}
