import { spawn, ChildProcess } from "node:child_process";
import request from "supertest";
import { randomBytes } from "node:crypto";
const token = randomBytes(32).toString("hex");
const url = "http://127.0.0.1:3419";
const client = request(url + "/api/v1");
const op = { "x-demo-role": "operator" },
  reader = { "x-demo-role": "reader" },
  service = { authorization: "Bearer " + token };
const run_id = "demo-42",
  period = { run_id, from: "2027-01-05T03:00:00Z", to: "2027-01-06T03:00:00Z" };
const event = {
  schema_version: 1,
  run_id,
  device_id: "B",
  recorded_at: "2027-01-05T21:00:00Z",
  event_id: "demo-42:B:2027-01-05T21:00:00Z",
  interval_s: 60,
  power_avg_w: 1500,
  temperature_c: 23.4,
  humidity_pct: 57,
};
let proc: ChildProcess;
beforeAll(async () => {
  proc = spawn(process.execPath, ["dist/apps/bff/main.js"], {
    env: {
      ...process.env,
      PORT: "3419",
      NODE_ENV: "test",
      FLOW_LOCAL: "1",
      INGEST_TOKEN: token,
      FLOW_DB: "memory://",
      DATABASE_URL: process.env.TEST_DATABASE_URL || "",
    },
    stdio: ["ignore", "pipe", "inherit"],
  });
  await new Promise<void>((ok, fail) => {
    proc.once("exit", () => fail(new Error("Falha ao iniciar API")));
    proc.stdout!.on("data", (d) => {
      if (String(d).includes("FLOW_READY")) ok();
    });
  });
}, 120000);
afterAll(() => {
  proc?.kill();
});
test("sem sessão, serviço sem acesso de leitura, visitante sem escrita", async () => {
  await client.get("/overview").query(period).expect(401);
  await client.get("/overview").set(service).query(period).expect(403);
  await client.post("/readings/batch").set(reader).send([event]).expect(403);
  await client.post("/demo/runs").set(reader).send({}).expect(403);
  await client.patch("/alerts/1").set(reader).send({}).expect(403);
});
test("restringe origem, host, tamanho do lote e identidade de serviço", async () => {
  await client
    .get("/rooms")
    .set(reader)
    .set("Origin", "https://example.invalid")
    .expect(403);
  await client
    .get("/rooms")
    .set(reader)
    .set("Host", "example.invalid")
    .expect(403);
  await client
    .post("/readings/batch")
    .set({ "x-demo-role": "ingest" })
    .send([event])
    .expect(401);
  await client
    .post("/readings/batch")
    .set(service)
    .send(Array(1001).fill(event))
    .expect(400);
});
test("importa uma semana, calcula o dia, confere a lacuna, CSV e semana inteira", async () => {
  const { body: b } = await client
    .get("/overview")
    .set(reader)
    .query(period)
    .expect(200);
  expect(b.rooms).toMatchObject([
    { id: "A", kwh: 3, cost: 2.7 },
    { id: "B", kwh: 6, cost: 5.4 },
    { id: "C", valid: 1430 },
  ]);
  expect(b.run).toMatchObject({ accepted: 30230, duplicates: 20 });
  expect(b.alerts).toHaveLength(2);
  const gap = {
    run_id,
    from: "2027-01-05T20:00:00Z",
    to: "2027-01-05T21:00:00Z",
  };
  const { body: c } = await client
    .get("/rooms/C/series")
    .set(reader)
    .query(gap)
    .expect(200);
  expect(c.points[0].power_avg_w).toBeNull();
  expect(c.valid).toBe(50);
  expect(c.expected).toBe(60);
  const csv = await client
    .get("/rooms/C/series")
    .set(reader)
    .query({ ...gap, format: "csv" })
    .expect(200);
  expect(csv.text.trim().split("\n")).toHaveLength(61);
  const week = await client
    .get("/overview")
    .set(reader)
    .query({ run_id, from: "2027-01-04T03:00:00Z", to: "2027-01-11T03:00:00Z" })
    .expect(200);
  expect(week.body.rooms.map((r: { valid: number }) => r.valid)).toEqual([
    10080, 10080, 10070,
  ]);
});
test("concorrência, isolamento, validação parcial, tarifas e resolução administrativa", async () => {
  const {
    body: { id },
  } = await client
    .post("/demo/runs")
    .set(op)
    .send({ scenario: "empty" })
    .expect(201);
  const row = { ...event, run_id: id, event_id: "new" };
  const batch = (rows: unknown[]) =>
    client.post("/readings/batch").set(service).send(rows).expect(201);
  const results = await Promise.all([batch([row]), batch([row])]);
  expect(results.map((x) => x.body.accepted).sort()).toEqual([0, 1]);
  const { body: b } = await batch([
    { ...row, humidity_pct: 130 },
    { ...row, interval_s: 0 },
    { ...row, device_id: "X" },
    { ...row, power_avg_w: 3 },
    row,
  ]);
  expect(b).toMatchObject({ invalid: 3, conflicts: 1, duplicates: 1 });
  const {
    body: { items },
  } = await client
    .get("/alerts")
    .set(op)
    .query({ run_id, room: "B" })
    .expect(200);
  const path = "/alerts/" + items[0].id,
    data = {
      run_id,
      version: items[0].version,
      state: "closed",
      reason: "Aula extra confirmada",
    };
  await client
    .patch(path)
    .set(op)
    .send({ ...data, run_id: id })
    .expect(404);
  await client
    .patch(path)
    .set(op)
    .send({ ...data, reason: " " })
    .expect(400);
  await client.patch(path).set(op).send(data).expect(200);
  await client.patch(path).set(op).send(data).expect(409);
  await client
    .post("/settings/A")
    .set(op)
    .send({ run_id: id, rate: -1 })
    .expect(400);
});

test("virada do dia, vigência, sobreposição, correção tardia e histórico", async () => {
  const {
    body: { id },
  } = await client
    .post("/demo/runs")
    .set(op)
    .send({ scenario: "empty" })
    .expect(201);
  const path = "/settings/B",
    since = "2027-01-06T03:00:00Z";
  const {
    body: [{ config }],
  } = await client.get(path).set(op).query({ run_id: id }).expect(200);
  const setting = { run_id: id, since, config, rate: 1.1 };
  await client
    .post(path)
    .set(op)
    .send({
      ...setting,
      config: {
        ...config,
        days: Array(7).fill([
          [1, 6],
          [5, 7],
        ]),
      },
    })
    .expect(400);
  await client.post(path).set(op).send(setting).expect(201);
  await client.post(path).set(op).send(setting).expect(409);
  const range = {
    run_id: id,
    from: "2027-01-06T02:50:00Z",
    to: "2027-01-06T03:10:00Z",
  };
  const rows = Array.from({ length: 20 }, (_, i) => ({
    ...event,
    run_id: id,
    event_id: "ev" + i,
    recorded_at: new Date(Date.parse(range.from) + 60000 * i).toISOString(),
  }));
  await client
    .post("/readings/batch")
    .set(service)
    .send(rows.slice(0, 16))
    .expect(201);
  const {
    body: {
      items: [alert],
    },
  } = await client
    .get("/alerts")
    .set(op)
    .query({ ...range, kind: "extra" })
    .expect(200);
  await client
    .patch("/alerts/" + alert.id)
    .set(op)
    .send({
      run_id: id,
      state: "ack",
      version: alert.version,
      reason: "verificado",
    })
    .expect(200);
  await client.post("/readings/batch").set(service).send(rows).expect(201);
  const { body: b } = await client
    .get("/overview")
    .set(reader)
    .query(range)
    .expect(200);
  expect(b.rooms[1]).toMatchObject({ kwh: 0.5, cost: 0.5 });
  const { body: hourly } = await client
    .get("/rooms/B/series")
    .set(reader)
    .query({ ...range, resolution: "hour" })
    .expect(200);
  expect(hourly.points).toHaveLength(1);
  expect(hourly.points[0]).toMatchObject({ kwh: 0.5, cost: 0.5, valid: 20 });
  expect(hourly.points[0].rates).toEqual(["0.90", "1.1"]);
  expect(
    b.alerts.filter((a: { kind: string }) => a.kind === "extra"),
  ).toMatchObject([
    {
      state: "ack",
      history: [{ reason: "verificado" }],
      evidence: { minutes: 20 },
    },
  ]);
});

test("pausa não inventa minutos, avanço isola o futuro e reenvio não altera o consumo", async () => {
  const {
    body: { id },
  } = await client
    .post("/demo/runs")
    .set(op)
    .send({ scenario: "replay", fault: true })
    .expect(201);
  const summary = async () =>
    (
      await client
        .get("/overview")
        .set(reader)
        .query({ ...period, run_id: id })
        .expect(200)
    ).body;
  const before = await summary();
  expect(before.rooms[0]).toMatchObject({ expected: 960, kwh: 0 });
  expect(before.alerts).toEqual([]);
  await client
    .patch("/demo/runs/" + id)
    .set(op)
    .send({ speed: 0, advance: 240 })
    .expect(200);
  const after = await summary();
  expect(after.rooms[1]).toMatchObject({ expected: 1200, kwh: 6 });
  expect(after.rooms[0].valid).toBe(1190);
  expect(after.alerts).toHaveLength(3);
  await client
    .post("/demo/runs/" + id + "/retry")
    .set(op)
    .send({})
    .expect(201);
  expect((await summary()).rooms[1].kwh).toBe(6);
  expect(
    (await client.get("/overview").set(reader).query(period)).body.rooms[0]
      .valid,
  ).toBe(1440);
});

test("avanços concorrentes partem do último minuto confirmado", async () => {
  const {
    body: { id },
  } = await client
    .post("/demo/runs")
    .set(op)
    .send({ scenario: "replay" })
    .expect(201);
  const step = () =>
    client
      .patch("/demo/runs/" + id)
      .set(op)
      .send({ speed: 0, advance: 120 })
      .expect(200);
  const responses = await Promise.all([step(), step()]);
  expect(responses.map((r) => r.body.observed).sort()).toEqual([2520, 2640]);
});
