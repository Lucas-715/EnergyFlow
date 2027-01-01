import { randomUUID } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { ConflictException } from "@nestjs/common";
import { z } from "zod";
import { schedule } from "./outbox";
import { begin, iso, week, getRun, Run, initial } from "./domain";
import { Store } from "./store";
export const creation = z.object({
  seed: z.int().min(0).max(2147483647).default(42),
  scenario: z.enum(["fixed", "realistic", "replay", "empty"]).default("fixed"),
  fault: z.boolean().default(false),
});
export class Demo {
  busy = new Set<string>();
  constructor(
    private db: Store,
    private url: string,
    private token: string,
  ) {}
  async create(body: unknown, id: string = randomUUID()) {
    const a = creation.parse(body);
    await this.db.tx(async (q) => {
      await q("INSERT INTO runs(id,seed,scenario,fault) VALUES($1,$2,$3,$4)", [
        id,
        a.seed,
        a.scenario,
        a.fault,
      ]);
      await q("INSERT INTO tariffs SELECT $1,id,$2,0.90 FROM rooms", [
        id,
        iso(begin),
      ]);
      await q("INSERT INTO schedules SELECT $1,id,$2,$3 FROM rooms", [
        id,
        iso(begin),
        JSON.stringify(initial),
      ]);
    });
    return this.load(id, a.scenario === "replay" ? 2400 : week);
  }
  async load(id: string, to: number) {
    if (this.busy.has(id))
      throw new ConflictException("Importação em andamento");
    this.busy.add(id);
    try {
      const run = await getRun(this.db.query, id);
      await this.db.query("UPDATE runs SET loading=true WHERE id=$1", [id]);
      if (run.scenario !== "empty")
        await promisify(execFile)(
          process.env.PYTHON || "python",
          [
            "tools/simulator/simulator.py",
            this.url,
            id,
            String(run.seed),
            run.scenario,
            String(run.observed),
            String(to),
            String(run.fault),
          ],
          {
            windowsHide: true,
            env: { ...process.env, INGEST_TOKEN: this.token },
          },
        );
      return await this.db.tx(async (q) => {
        await q(
          "UPDATE runs SET observed=$2,loading=false,speed=CASE WHEN $2=10080 THEN 0 ELSE speed END WHERE id=$1",
          [id, to],
        );
        const r = await getRun(q, id, true);
        await schedule(q, r);
        return r;
      });
    } finally {
      this.busy.delete(id);
    }
  }
  async tick() {
    const active = await this.db.query<Run>(
      "SELECT * FROM runs WHERE speed>0 AND observed<10080",
    );
    for (const r of active)
      if (!this.busy.has(r.id))
        await this.load(r.id, Math.min(week, r.observed + r.speed));
  }
  async init() {
    const all = await this.db.query<Run>("SELECT * FROM runs");
    if (!all.length) await this.create({}, "demo-42");
    for (const r of all)
      if (r.loading)
        await this.load(
          r.id,
          r.scenario === "replay" ? Math.max(2400, r.observed) : week,
        );
  }
}
