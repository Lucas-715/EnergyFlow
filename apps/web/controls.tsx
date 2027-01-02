import experiment from "../../packages/contracts/forecast.json";
import { num } from "../../packages/ui";
import { useState, FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, Role, Run, Setting } from "../../packages/contracts";
import { stamp, tariff } from "../../packages/ui";
const days = [
  "Domingo",
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
];
const clock = (n: number) =>
  String(Math.floor(n / 60)).padStart(2, "0") +
  ":" +
  String(n % 60).padStart(2, "0");
const ranges = (v: number[][]) =>
  v.map(([a, b]) => clock(a) + "-" + clock(b)).join(", ");
function parseRanges(text: string) {
  let prev = 0;
  if (!text.trim()) return [];
  return text.split(",").map((range) => {
    const m = range
      .trim()
      .match(/^([01]\d|2[0-3]):([0-5]\d)-([01]\d|2[0-4]):([0-5]\d)$/);
    if (!m) throw Error("Use HH:mm-HH:mm, por exemplo 08:00-18:00.");
    const a = +m[1] * 60 + +m[2],
      b = +m[3] * 60 + +m[4];
    if (a < prev || a >= b || b > 1440)
      throw Error("Confira a ordem e remova horários sobrepostos.");
    prev = b;
    return [a, b];
  });
}
type Props = { role: Role; run: string };
export function Settings({ run, role }: Props) {
  const [room, pick] = useState("B"),
    [notice, say] = useState("");
  const path = "settings/" + room;
  const { data, isError, refetch } = useQuery({
    queryKey: [role, path, run],
    queryFn: ({ signal }) =>
      api<Setting[]>(path + "?run_id=" + run, role, signal),
  });
  const cache = useQueryClient();
  const current = data?.[0],
    config = current?.config;
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      field = (k: string) => String(f.get(k));
    try {
      const since = new Date(field("since") + ":00-03:00");
      if (since <= new Date(current!.since))
        throw Error("Use uma vigência posterior à última.");
      const exceptions = { ...config!.exceptions };
      if (field("date"))
        exceptions[field("date")] = parseRanges(field("special"));
      const limits = Object.fromEntries(
        ["watts", "duration", "gap", "percent"].map((k) => [k, +field(k)]),
      );
      await api(path, role, undefined, {
        run_id: run,
        rate: +field("rate"),
        since: since.toISOString(),
        config: {
          ...limits,
          zone: field("zone"),
          days: days.map((d) => parseRanges(field(d))),
          exceptions,
        },
      });
      say("Vigência salva. Ocorrências recalculadas.");
      await cache.invalidateQueries();
    } catch (err) {
      say((err as Error).message);
    }
  }
  return (
    <section className="panel form">
      <div className="between">
        <h2>Tarifa e calendário</h2>
        <select
          aria-label="Sala"
          value={room}
          onChange={(e) => {
            pick(e.target.value);
            say("");
          }}
        >
          {["A", "B", "C"].map((r) => (
            <option key={r} value={r}>
              Sala {r}
            </option>
          ))}
        </select>
      </div>
      {isError && (
        <button onClick={() => refetch()}>
          Falha na leitura. Tentar novamente
        </button>
      )}
      {data?.map((d) => (
        <details key={d.since}>
          <summary>
            {stamp(d.since)} · R$ {tariff(d.rate)}/kWh · {d.config.zone}
          </summary>
          {d.config.days.map((v, i) => (
            <p key={i}>
              {days[i]} · {ranges(v) || "Fechado"}
            </p>
          ))}
          {Object.entries(d.config.exceptions).map(([date, v]) => (
            <p key={date}>
              {date} · {ranges(v) || "Fechado"}
            </p>
          ))}
        </details>
      ))}
      {role === "reader" ? (
        <p>Somente consulta.</p>
      ) : (
        current &&
        config && (
          <form key={room + current.since} onSubmit={save}>
            <h3>Nova vigência</h3>
            <div className="fields">
              <label>
                Início em Fortaleza
                <input
                  required
                  type="datetime-local"
                  name="since"
                  min="2027-01-04T00:01"
                  max="2027-01-10T23:59"
                  defaultValue="2027-01-05T18:00"
                />
              </label>
              <label>
                Tarifa em R$/kWh
                <input
                  name="rate"
                  type="number"
                  min="0"
                  step=".0001"
                  required
                  defaultValue={current.rate}
                />
              </label>
              <label>
                Fuso do calendário
                <select name="zone" defaultValue={config.zone}>
                  {["America/Fortaleza", "America/Sao_Paulo", "UTC"].map(
                    (z) => (
                      <option key={z}>{z}</option>
                    ),
                  )}
                </select>
              </label>
            </div>
            <h3>Expediente semanal</h3>
            <p>
              Separe períodos por vírgula, como 08:00-12:00, 13:00-18:00. Deixe
              vazio para fechar.
            </p>
            <div className="fields">
              {days.map((name, i) => (
                <label key={name}>
                  {name}
                  <input name={name} defaultValue={ranges(config.days[i])} />
                </label>
              ))}
              <label>
                Data da exceção
                <input
                  type="date"
                  name="date"
                  min="2027-01-04"
                  max="2027-01-10"
                />
              </label>
              <label>
                Expediente excepcional
                <input name="special" placeholder="Fechado" />
              </label>
            </div>
            <h3>Limites</h3>
            <div className="fields">
              {(["watts", "duration", "gap", "percent"] as const).map(
                (k, i) => (
                  <label key={k}>
                    {
                      [
                        "Potência (W)",
                        "Duração (min)",
                        "Sem comunicação (min)",
                        "Mediana (%)",
                      ][i]
                    }
                    <input
                      name={k}
                      type="number"
                      required
                      min={[0, 1, 1, 100][i]}
                      defaultValue={config[k]}
                    />
                  </label>
                ),
              )}
            </div>
            <button className="primary">Salvar vigência</button>
          </form>
        )
      )}
      <p role="status">{notice}</p>
    </section>
  );
}
const labels: Record<string, string> = {
  fixed: "Semana de referência",
  replay: "Reprodução a partir das 16h",
  realistic: "Ciclos de compressor",
  empty: "Entrada manual",
};
export function Demo({
  run,
  role,
  select,
}: { select: (v: string) => void } & Props) {
  const cache = useQueryClient();
  const [message, say] = useState(""),
    [busy, wait] = useState(false);
  const { data, refetch, isError } = useQuery({
    queryKey: [role, "runs"],
    queryFn: ({ signal }) => api<Run[]>("demo/runs", role, signal),
    refetchInterval: 2000,
  });
  const r = data?.find((d) => d.id === run);
  async function send(mode: string, body: object) {
    wait(true);
    say("Processando a execução…");
    try {
      const res = await api<Run>(
        "demo/runs" +
          (mode === "new"
            ? ""
            : "/" + run + (mode === "retry" ? "/retry" : "")),
        role,
        undefined,
        body,
        mode === "clock" ? "PATCH" : "POST",
      );
      if (mode === "new") select(res.id);
      say(
        mode === "retry"
          ? res.duplicates + " leituras repetidas. " + res.accepted + " novas."
          : "Execução atualizada.",
      );
      await cache.invalidateQueries();
    } catch (err) {
      say((err as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="grid controls">
      <section className="panel form">
        <h2>Relógio virtual</h2>
        {isError && (
          <button onClick={() => refetch()}>
            Falha ao consultar. Tentar novamente
          </button>
        )}
        <label>
          Execução
          <select value={run} onChange={(e) => select(e.target.value)}>
            {data?.map((x) => (
              <option key={x.id} value={x.id}>
                {labels[x.scenario]} · {x.id.slice(0, 8)} ·{" "}
                {stamp(x.created_at)}
              </option>
            ))}
          </select>
        </label>
        {r && (
          <>
            <h2>{stamp(Date.UTC(2027, 0, 4, 3) + r.observed * 60000)}</h2>
            <p>
              {r.observed === 10080
                ? "Histórico completo"
                : r.speed
                  ? r.speed + " min por ciclo"
                  : "Pausado"}{" "}
              · Semente {r.seed} · {r.accepted} válidas · {r.duplicates}{" "}
              duplicadas
            </p>
            {role === "operator" && (
              <div className="actions">
                {r.scenario === "replay" && r.observed < 10080 && (
                  <>
                    {[0, 1, 10, 60].map((n, i) => (
                      <button
                        key={n}
                        disabled={busy}
                        onClick={() => send("clock", { speed: n })}
                      >
                        {["Pausar", "Retomar", "10 min/s", "60 min/s"][i]}
                      </button>
                    ))}
                    <button
                      disabled={busy}
                      onClick={() => send("clock", { speed: 0, advance: 240 })}
                    >
                      Avançar 4 horas
                    </button>
                  </>
                )}
                <button disabled={busy} onClick={() => send("retry", {})}>
                  Reenviar lote de B
                </button>
              </div>
            )}
          </>
        )}
        <button onClick={() => select("demo-42")}>Voltar à referência</button>
        <p role="status">{message}</p>
      </section>
      <section className="panel form">
        <h2>Nova execução</h2>
        <p>O reinício preserva as execuções anteriores.</p>
        {role === "reader" ? (
          <p>Somente consulta.</p>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              send("new", {
                seed: Number(f.get("seed")),
                scenario: f.get("scenario"),
                fault: f.has("fault"),
              });
            }}
          >
            <label>
              Cenário
              <select name="scenario" defaultValue="replay">
                {["replay", "fixed", "realistic"].map((k) => (
                  <option key={k} value={k}>
                    {labels[k]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Semente
              <input
                name="seed"
                type="number"
                min="0"
                required
                defaultValue="42"
              />
            </label>
            <label className="actions">
              <input type="checkbox" name="fault" />
              Injetar falha em A às 16h30 (10 min)
            </label>
            <button disabled={busy} className="primary">
              Iniciar nova execução
            </button>
          </form>
        )}
      </section>
      <section className="panel form" style={{ gridColumn: "1/-1" }}>
        <h2>Previsão horária · experimento independente</h2>
        <p>
          12 semanas sintéticas, com 8 para treino, 2 para validação e 2 para
          teste. Os dados não correspondem às salas da demonstração.
        </p>
        <h3>Erro absoluto médio no teste</h3>
        <p>
          Árvores · {num(experiment.tree, 5)} kWh por hora
          <br />
          Semana anterior · {num(experiment.previous, 5)} kWh por hora
        </p>
        <p>
          Falhas identificadas em {experiment.matches} de {experiment.total}{" "}
          episódios. Precisão de {num(experiment.precision * 100, 0)}% e
          revocação de {num(experiment.recall * 100, 0)}%. A amostra pequena e o
          clima simulado limitam a generalização.
        </p>
        <details>
          <summary>Conferir o primeiro dia de teste</summary>
          <div
            className="scroll"
            role="region"
            aria-label="Tabela de previsão"
            tabIndex={0}
          >
            <table>
              <caption>Demanda por hora em kWh</caption>
              <thead>
                <tr>
                  <th>Hora</th>
                  <th>Árvores</th>
                  <th>Semana anterior</th>
                  <th>Observado</th>
                </tr>
              </thead>
              <tbody>
                {experiment.samples.map((r) => (
                  <tr key={r.hour}>
                    <td>{r.hour}h</td>
                    <td>{num(r.estimate, 3)}</td>
                    <td>{num(r.previous, 3)}</td>
                    <td>{num(r.actual, 3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>
    </div>
  );
}
