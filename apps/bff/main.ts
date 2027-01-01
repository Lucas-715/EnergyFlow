import "reflect-metadata";
import { counts, measure } from "./telemetry";
import { schedule } from "./outbox";
import { describeAPI } from "./contract";
import { issuer, verifyIdentity } from "./auth";
import {
  watchFile,
  unwatchFile,
  existsSync,
  unlinkSync,
  mkdirSync,
} from "node:fs";
let ready = false;
import { NestFactory } from "@nestjs/core";
import {
  Module,
  Controller,
  Post,
  Get,
  Patch,
  Query,
  Param,
  Body,
  Req,
  Res,
  ConflictException,
  NotFoundException,
  ForbiddenException,
  UnauthorizedException,
  HttpException,
  SetMetadata,
  CanActivate,
  ExecutionContext,
  ArgumentsHost,
  Catch,
  ExceptionFilter,
} from "@nestjs/common";
import { SwaggerModule, DocumentBuilder, ApiBody } from "@nestjs/swagger";
import { Request, Response, json, static as assets } from "express";
import { randomBytes } from "node:crypto";
import { resolve } from "node:path";
import { writeFileSync } from "node:fs";
import { z } from "zod";
import { connect, Store } from "./store";
import { Demo, creation } from "./demo";
import {
  getRun,
  runId,
  room,
  config,
  stamp,
  week,
  begin,
  minute,
} from "./domain";
import { ingest, reading } from "./ingestion";
import { overview, series, list } from "./queries";

const port = Number(process.env.PORT || 3100);
const url = "http://127.0.0.1:" + port;
const local =
  process.env.FLOW_LOCAL === "1" && process.env.NODE_ENV !== "production";
const simulated =
  local ||
  (process.env.FLOW_DEMO === "1" && process.env.NODE_ENV !== "production");
const token = process.env.INGEST_TOKEN || randomBytes(32).toString("hex");
let db: Store, demo: Demo;
type UserRequest = Request & { actor: string; role: string };
const access = (role: string) => SetMetadata("role", role);
class Guard implements CanActivate {
  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest<UserRequest>();
    const need = Reflect.getMetadata("role", ctx.getHandler()) ?? "reader";
    if (need === "public") return true;
    const auth = req.header("authorization");
    if (local) {
      const role =
        auth === "Bearer " + token ? "ingest" : req.header("x-demo-role");
      if (
        !role ||
        !["reader", "operator", "ingest"].includes(role) ||
        (role === "ingest" && auth !== "Bearer " + token)
      )
        throw new UnauthorizedException();
      req.actor = "demo-" + role;
      req.role = role;
    } else if (simulated && auth === "Bearer " + token) {
      req.role = "ingest";
      req.actor = "simulator";
    } else {
      Object.assign(req, await verifyIdentity(auth));
    }
    if (req.role !== need && !(req.role === "operator" && need === "reader"))
      throw new ForbiddenException();
    return true;
  }
}
@Catch()
class Errors implements ExceptionFilter {
  catch(e: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    const status =
      e instanceof z.ZodError
        ? 400
        : e instanceof HttpException
          ? e.getStatus()
          : 500;
    if (status === 500)
      console.error(
        "Erro interno",
        e instanceof Error ? e.name : "",
        (e as { code?: string })?.code,
        e instanceof Error
          ? e.stack
              ?.split("\n")
              .filter((l) => l.startsWith("    at"))
              .slice(0, 3)
          : "",
      );
    const message =
      e instanceof z.ZodError
        ? "Confira os campos informados. " + e.issues[0].path.join(".")
        : e instanceof HttpException
          ? e.message
          : "Falha no processamento";
    res.status(status).json({ status, message });
  }
}

const change = z
  .strictObject({
    run_id: runId,
    version: z.int().positive(),
    state: z.enum(["ack", "closed"]),
    reason: z.string().trim().max(500).default(""),
  })
  .refine((d) => d.state !== "closed" || !!d.reason);
const setting = z.strictObject({
  run_id: runId,
  rate: z.number().min(0).max(10000),
  since: stamp,
  config,
});
const apiBody = (schema: z.ZodType) =>
  ApiBody({
    schema: JSON.parse(
      JSON.stringify(
        z.toJSONSchema(schema, { target: "openapi-3.0", io: "input" }),
      ),
    ),
  });
@Controller("api/v1")
class Api {
  @Get("health") @access("public") health() {
    if (!ready) throw new HttpException("Inicializando simulação", 503);
    return db
      .query("SELECT 1")
      .then(() => ({ ready, local, simulated, issuer }));
  }
  @Get("session") session(@Req() req: UserRequest) {
    return { role: req.role, local };
  }
  @Post("readings/batch")
  @access("ingest")
  @apiBody(z.array(reading).min(1).max(1000))
  batch(@Body() body: unknown) {
    return measure("readings.batch", async () => {
      const r = await ingest(db, body);
      for (const result of [
        "accepted",
        "invalid",
        "conflicts",
        "duplicates",
      ] as const)
        counts.add(r[result], { result });
      return r;
    });
  }
  @Get("overview") summary(@Query() query: unknown) {
    return measure("overview", () => overview(db.query, query));
  }
  @Get("rooms") rooms() {
    return db.query("SELECT * FROM rooms ORDER BY id");
  }
  @Get("rooms/:id/series") async chart(
    @Param("id") id: string,
    @Query() query: unknown,
    @Res({ passthrough: true }) res: Response,
  ) {
    const output = await series(db.query, id, query);
    if (typeof output === "string")
      res.type("text/csv").attachment("sala-" + id + ".csv");
    return output;
  }
  @Get("alerts") alerts(@Query() query: unknown) {
    return list(db.query, query);
  }
  @Patch("alerts/:id")
  @access("operator")
  @apiBody(change)
  update(
    @Param("id") id: string,
    @Body() body: unknown,
    @Req() req: UserRequest,
  ) {
    const a = change.parse(body);
    return db.tx(async (q) => {
      const [row] = await q(
        "SELECT version,state FROM alerts WHERE id=$1 AND run_id=$2 AND current_record FOR UPDATE",
        [z.coerce.number().int().positive().parse(id), a.run_id],
      );
      if (!row) throw new NotFoundException();
      if (
        row.version !== a.version ||
        row.state === "closed" ||
        row.state === a.state
      )
        throw new ConflictException("Ocorrência alterada. Atualize os dados.");
      const [result] = await q(
        "UPDATE alerts SET state=$2,version=version+1 WHERE id=$1 RETURNING *",
        [id, a.state],
      );
      await q(
        "INSERT INTO alert_history(alert_id,actor,state,reason,version) VALUES($1,$2,$3,$4,$5)",
        [id, req.actor, a.state, a.reason, result.version],
      );
      return result;
    });
  }
  @Get("settings/:id") async settings(
    @Param("id") id: string,
    @Query("run_id") run: string,
  ) {
    await getRun(db.query, run);
    return db.query(
      "SELECT * FROM schedules JOIN tariffs USING(run_id,room,since) WHERE run_id=$1 AND room=$2 ORDER BY since DESC",
      [run, room.parse(id)],
    );
  }
  @Post("settings/:id")
  @access("operator")
  @apiBody(setting)
  save(@Param("id") id: string, @Body() body: unknown) {
    const a = setting.parse(body);
    return db.tx(async (q) => {
      const r = await getRun(q, a.run_id, true);
      const values = [r.id, room.parse(id), a.since];
      if (
        Date.parse(a.since) >= begin + week * minute ||
        (
          await q(
            "SELECT 1 FROM tariffs WHERE run_id=$1 AND room=$2 AND since>=$3",
            values,
          )
        ).length
      )
        throw new ConflictException(
          "Escolha uma vigência posterior à última, dentro da semana.",
        );
      await q("INSERT INTO tariffs VALUES($1,$2,$3,$4)", [...values, a.rate]);
      await q("INSERT INTO schedules VALUES($1,$2,$3,$4)", [
        ...values,
        JSON.stringify(a.config),
      ]);
      await schedule(q, r);
      return a;
    });
  }
  @Get("demo/runs") runs() {
    return db.query(
      "SELECT * FROM runs WHERE NOT loading OR observed>0 ORDER BY created_at DESC",
    );
  }
  @Post("demo/runs")
  @access("operator")
  @apiBody(creation)
  create(@Body() body: unknown) {
    if (!simulated) throw new ForbiddenException();
    return demo.create(body);
  }
  @Patch("demo/runs/:id")
  @access("operator")
  async clock(@Param("id") id: string, @Body() body: unknown) {
    if (!simulated) throw new ForbiddenException();
    const a = z
      .object({
        speed: z.int().min(0).max(240),
        advance: z.int().min(1).max(1440).optional(),
      })
      .parse(body);
    const r = await getRun(db.query, id);
    if ((a.advance && demo.busy.has(id)) || r.scenario !== "replay")
      throw new ConflictException("Aguarde a reprodução ou crie uma nova.");
    await db.query("UPDATE runs SET speed=$2 WHERE id=$1", [id, a.speed]);
    return a.advance
      ? demo.load(id, Math.min(week, r.observed + a.advance))
      : getRun(db.query, id);
  }
  @Post("demo/runs/:id/retry")
  @access("operator")
  async retry(@Param("id") id: string) {
    if (!simulated) throw new ForbiddenException();
    const rows = await db.query(
      `SELECT 1 schema_version,event_id,run_id,device_id,recorded_at,power_avg_w::float8,interval_s,temperature_c::float8,humidity_pct::float8 FROM readings WHERE run_id=$1 AND device_id='B' ORDER BY recorded_at DESC LIMIT 20`,
      [runId.parse(id)],
    );
    if (!rows.length) throw new NotFoundException();
    return ingest(db, JSON.parse(JSON.stringify(rows)));
  }
}
@Module({ controllers: [Api] })
class App {}
async function main() {
  const app = await NestFactory.create(App, {
    logger: false,
    bodyParser: false,
    abortOnError: false,
  });
  app.use((req: Request, res: Response, next: () => void) => {
    if (
      !["127.0.0.1:" + port, "localhost:" + port].includes(
        req.headers.host || "",
      ) ||
      (req.headers.origin &&
        ![url, "http://localhost:" + port].includes(req.headers.origin))
    )
      return res.sendStatus(403);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    next();
  });
  app.use(json({ limit: "1mb" }));
  app.useGlobalGuards(new Guard());
  app.useGlobalFilters(new Errors());
  const doc = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle("EnergyFlow")
      .setVersion("1")
      .addBearerAuth()
      .build(),
  );
  if (process.argv.includes("--contract")) {
    writeFileSync(
      "packages/contracts/openapi.json",
      JSON.stringify(describeAPI(doc), null, 2) + "\n",
    );
    return app.close();
  }
  db = await connect();
  demo = new Demo(db, url + "/api/v1", token);
  app.use(assets(resolve("apps/web/dist")));
  app.use((req: Request, res: Response, next: () => void) => {
    if (
      req.method === "GET" &&
      /^\/(overview|alerts|rooms\/[^/]+|settings|demo)$/.test(req.path)
    )
      res.sendFile(resolve("apps/web/dist/index.html"));
    else next();
  });
  await app.listen(port, "127.0.0.1");
  if (simulated) await demo.init();
  ready = true;
  const control = ".local/server-" + port;
  if (simulated) {
    mkdirSync(".local", { recursive: true });
    writeFileSync(control, String(process.pid));
    watchFile(control, { interval: 500 }, () => {
      if (!existsSync(control)) void shutdown();
    });
  }
  const timer = setInterval(() => {
    if (simulated) demo.tick().catch(() => console.error("Erro no relógio"));
  }, 1000);
  console.log("FLOW_READY " + url + "/overview");
  async function shutdown() {
    unwatchFile(control);
    if (simulated && existsSync(control)) unlinkSync(control);
    clearInterval(timer);
    await app.close();
    await db.close();
  }
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}
main().catch((e) => {
  console.error("Falha ao iniciar", e.name, e.code, e.message?.slice(0, 150));
  process.exit(1);
});
