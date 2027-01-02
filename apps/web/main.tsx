import { useState, useEffect, useRef, ReactNode } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  useLocation,
  useSearchParams,
  Link,
} from "react-router-dom";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import {
  LayoutDashboard,
  SlidersHorizontal,
  FlaskConical,
  Bell,
  ChevronDown,
  Building2,
  ArrowLeft,
  ArrowRight,
  Download,
  X,
  RefreshCw,
  Info,
  UserRound,
  TriangleAlert,
  Radio,
} from "lucide-react";
import { api, Overview, Alert, Role, Series } from "../../packages/contracts";
import {
  CoverageBadge,
  RoomCard,
  DateRangePicker,
  AlertPanel,
  EnergyChart,
  money,
  tariff,
  num,
  time,
  stamp,
  power,
  names,
  states,
} from "../../packages/ui";
import "@fontsource-variable/inter";
import "./style.css";
import { useCenter } from "./federation";
import { Settings, Demo } from "./controls";

const client = new QueryClient({
  defaultOptions: { queries: { staleTime: 15000, retry: 1 } },
});
const nav = [
  ["/overview", "Visão geral", LayoutDashboard],
  ["/alerts", "Ocorrências", Bell],
  ["/demo", "Simulação", FlaskConical],
  ["/settings", "Configurações", SlidersHorizontal],
] as const;
const colors = ["#078373", "#4259c5", "#98632b"];
function useData<T>(path: string, role: Role, poll = false) {
  return useQuery({
    queryKey: [role, path],
    queryFn: ({ signal }) => api<T>(path, role, signal),
    refetchInterval: poll ? 5000 : false,
  });
}
function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!,
      trigger = document.activeElement as HTMLElement;
    el.showModal();
    return () => {
      el.close();
      trigger?.focus();
    };
  }, []);
  return (
    <dialog ref={ref} aria-label={title} onCancel={close}>
      <div className="between">
        <h2>{title}</h2>
        <button aria-label="Fechar" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
function Evidence({
  alert: a,
  close,
  role,
  run,
}: {
  alert: Alert;
  close: () => void;
  role: Role;
  run: string;
}) {
  const [reason, set] = useState(""),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  async function change(state: string) {
    wait(true);
    try {
      await api(
        "alerts/" + a.id,
        role,
        undefined,
        { run_id: run, state, version: a.version, reason },
        "PATCH",
      );
      await client.invalidateQueries();
      close();
    } catch (e) {
      fail((e as Error).message);
      wait(false);
      void client.invalidateQueries();
    }
  }
  const e = a.evidence;
  return (
    <Modal title={"Sala " + a.room + " · " + names[a.kind]} close={close}>
      <p>
        {stamp(e.start)} até {e.end ? stamp(e.end) : "agora"}
      </p>
      <p>
        Disparo às {time(e.trigger)} após {(e.trigger - e.start) / 60000} min.{" "}
        {e.minutes} min de ocorrência.
      </p>
      <p>
        {a.kind === "offline"
          ? "Falha de comunicação. Não é possível inferir desligamento."
          : num(e.kwh) +
            " kWh · " +
            money(e.cost) +
            ". A ausência de aula não comprova sala vazia."}
      </p>
      <h3>Histórico · {states[a.state]}</h3>
      {a.history.map((h, i) => (
        <p key={i}>
          {stamp(h.created_at)} · {h.actor} · {states[h.state]}
          <br />
          {h.reason}
        </p>
      ))}
      {role === "reader" ? (
        <p>Acesso de visitante. Apenas consulta.</p>
      ) : (
        a.state !== "closed" && (
          <>
            <label>
              Justificativa para encerrar
              <textarea
                maxLength={500}
                value={reason}
                onChange={(e) => set(e.target.value)}
              />
            </label>
            <div className="actions">
              {a.state === "open" && (
                <button disabled={busy} onClick={() => change("ack")}>
                  Reconhecer
                </button>
              )}
              <button
                className="primary"
                disabled={busy || !reason.trim()}
                onClick={() => change("closed")}
              >
                Encerrar
              </button>
            </div>
          </>
        )
      )}
      {error && <p role="alert">{error}</p>}
    </Modal>
  );
}

function useFilter(key: string, defaultValue: string) {
  const [p, update] = useSearchParams();
  return [
    p.get(key) ?? defaultValue,
    (v: string) => {
      const next = new URLSearchParams(p);
      next.set(key, v);
      update(next);
    },
  ] as const;
}

function Dashboard({
  data: d,
  open,
  search,
}: {
  data: Overview;
  open: (a: Alert) => void;
  search: string;
}) {
  const [display, setDisplay] = useFilter("chart", "shift"),
    zoom = display !== "all",
    [calc, show] = useState(false);
  const oneDay = new URLSearchParams(search).get("day") !== "week";
  const rooms = d.rooms.filter(
    (r) => Array.isArray(r.timeline) && Array.isArray(r.rates),
  );
  const prices = [...new Set(rooms.flatMap((r) => r.rates))];
  const total = d.rooms.reduce((n, r) => n + (r.kwh ?? 0), 0);
  const extra = d.alerts.filter((a) => a.kind === "extra");
  const gaps = d.alerts.filter((a) => a.kind === "offline");
  const max = Math.max(
    1500,
    ...rooms.flatMap((r) => r.timeline.map((t) => t[1] ?? 0)),
  );
  return (
    <>
      <div className="grid">
        <section className="panel plot">
          <div className="between">
            <h2>Potência por sala</h2>
            {oneDay && (
              <div className="tabs">
                {[true, false].map((v) => (
                  <button
                    key={String(v)}
                    aria-pressed={zoom === v}
                    onClick={() => setDisplay(v ? "shift" : "all")}
                  >
                    {v ? "15h – 21h" : "Dia inteiro"}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="legend">
            <span>
              <i />
              Expediente
            </span>
            <span>
              <i />
              Sem leitura
            </span>
            <small>Potência média em W</small>
          </div>
          {rooms.length !== d.rooms.length && (
            <p role="alert">
              Série indisponível para uma das salas. Atualize os dados.
            </p>
          )}
          {rooms.map((r, i) => {
            const samples =
              zoom && oneDay ? r.timeline.slice(900, 1260) : r.timeline;
            return (
              <div key={r.id} className="track">
                <Link to={"/rooms/" + r.id + search}>
                  <i className={"dot " + r.id} />
                  Sala {r.id}
                </Link>
                <div className="scale">
                  <span>{num(max, 0)}</span>
                  <span>0</span>
                </div>
                <EnergyChart
                  color={colors[i]}
                  label={"Sala " + r.id + " · potência"}
                  samples={samples}
                  max={max}
                  height={76}
                  axis={i === rooms.length - 1}
                />
              </div>
            );
          })}
          <div className="foot">
            <span>Horário de Fortaleza</span>
            <button className="text" onClick={() => show(true)}>
              <Info />
              Como é calculado?
            </button>
          </div>
        </section>
        <aside className="panel urgent">
          <div className="between">
            <h2>
              Ocorrências <span className="count">{d.alerts.length}</span>
            </h2>
            <Link to={"/alerts" + search} aria-label="Ver ocorrências">
              <ArrowRight />
            </Link>
          </div>
          {extra.length > 0 && (
            <div className="focus">
              <span>
                Custo extra a investigar ·{" "}
                {extra.length === 1
                  ? `Sala ${extra[0].room}`
                  : extra.length + " episódios"}
              </span>
              <strong>
                {money(extra.reduce((s, a) => s + (a.evidence.cost ?? 0), 0))}
              </strong>
              <small>
                {num(extra.reduce((s, a) => s + (a.evidence.kwh ?? 0), 0))} kWh
                fora do expediente
              </small>
            </div>
          )}
          {d.alerts.slice(0, 3).map((a) => (
            <AlertPanel key={a.id} alert={a} onOpen={() => open(a)} />
          ))}
          {!d.alerts.length && <p>Sem ocorrências no período.</p>}
          {gaps.length > 0 && (
            <p className="note">
              A falha de comunicação indica dados parciais.
            </p>
          )}
        </aside>
      </div>
      <section className="panel comparison">
        <div className="between">
          <h2>Comparativo das salas</h2>
          <small>
            Tarifa {prices.map((n) => "R$ " + tariff(n)).join(" / ") || "—"}/kWh
          </small>
        </div>
        <div className="roomrow head">
          <span>Sala</span>
          <span>Consumo</span>
          <span>Custo estimado</span>
          <span>Cobertura</span>
          <span>Última potência</span>
        </div>
        {rooms.map((r) => (
          <RoomCard key={r.id} room={r} href={"/rooms/" + r.id + search} />
        ))}
        <div className="foot">
          Total registrado ·{" "}
          {d.rooms.some((r) => r.valid) ? num(total) + " kWh" : "Sem leitura"}
          {d.rooms.some((r) => r.valid < r.expected) ? " (parcial)" : ""}
        </div>
      </section>
      {calc && (
        <Modal title="Cálculo dos indicadores" close={() => show(false)}>
          <p>
            Energia em kWh = soma de potência média em W × segundos válidos ÷
            3.600.000.
          </p>
          <p>
            O custo soma a energia de cada minuto vezes a tarifa vigente.
            Tarifas no período em R$/kWh: {prices.map(tariff).join(" / ")}.
          </p>
          <p>
            Cobertura = minutos válidos únicos ÷ minutos esperados até o relógio
            virtual. O custo extra considera o episódio completo, incluindo os
            minutos até o disparo. Não representa uma economia garantida ou uma
            fatura.
          </p>
        </Modal>
      )}
    </>
  );
}
function Details({
  id,
  query,
  role,
  search,
}: {
  id: string;
  query: string;
  role: Role;
  search: string;
}) {
  const [page, set] = useState(0),
    [resolution, choose] = useFilter("resolution", "minute"),
    res = resolution === "hour" ? "hour" : "minute";
  const [error, fail] = useState("");
  const [slice, selectSlice] = useFilter("slice", "period");
  const week = new URLSearchParams(search).get("day") === "week";
  const zoom = !week && slice === "17";
  const range = new URLSearchParams(query);
  if (zoom) {
    const start = Date.parse(range.get("from")!);
    range.set("from", new Date(start + 17 * 3600000).toISOString());
    range.set("to", new Date(start + 18 * 3600000).toISOString());
  }
  const path = "rooms/" + id + "/series?" + range + "&resolution=" + res;
  const result = useData<Series>(path, role, true);
  // O agregado horário não localiza os minutos ausentes dentro de cada hora.
  const minutePath = "rooms/" + id + "/series?" + range + "&resolution=minute";
  const detail = useQuery({
    queryKey: [role, minutePath],
    queryFn: ({ signal }) => api<Series>(minutePath, role, signal),
    enabled: res === "hour",
    refetchInterval: 5000,
  });
  const d = result.data;
  async function csv() {
    try {
      const text = await api<string>(path + "&format=csv", role);
      const link = document.createElement("a");
      link.href = URL.createObjectURL(
        new Blob(["\uFEFF" + text], { type: "text/csv" }),
      );
      link.download = "sala-" + id + ".csv";
      link.click();
      URL.revokeObjectURL(link.href);
    } catch {
      fail("Falha na exportação. Tente novamente.");
    }
  }
  if (!d)
    return (
      <p>
        {result.isError ? "Falha ao consultar a sala." : "Buscando leituras…"}
      </p>
    );
  const a = d.points;
  const chart = res === "hour" ? (detail.data?.points ?? []) : a;
  const gap = chart.find((p) => p.power_avg_w === null);
  return (
    <section className="panel detail">
      <div className="between">
        <Link to={"/overview" + search}>
          <ArrowLeft />
          Visão geral
        </Link>
        <div className="actions">
          <button
            disabled={week}
            title={week ? "Selecione um dia para ampliar" : undefined}
            aria-pressed={zoom}
            onClick={() => {
              selectSlice(zoom ? "period" : "17");
              set(0);
            }}
          >
            {zoom ? "Voltar ao período" : "17h – 18h"}
          </button>
          <select
            value={res}
            aria-label="Resolução"
            onChange={(e) => {
              choose(e.target.value);
              set(0);
            }}
          >
            <option value="minute">Por minuto</option>
            <option value="hour">Por hora</option>
          </select>
          <button onClick={csv}>
            <Download />
            CSV
          </button>
        </div>
      </div>
      {(error || result.isError) && (
        <p role="alert">
          {error ||
            "Sem conexão. Últimos dados às " + time(result.dataUpdatedAt)}
        </p>
      )}
      <h2>
        {num(d.kwh)} kWh · {money(d.cost)} <CoverageBadge {...d} />
      </h2>
      <p>
        {d.valid} de {d.expected} minutos com potência válida.{" "}
        {gap &&
          "Primeira lacuna às " +
            time(gap.at) +
            ". Sem leitura não significa 0 W."}{" "}
        Temperatura em {d.temperatureValid} minutos e umidade em{" "}
        {d.humidityValid}.
      </p>
      <div className="legend">
        <span>
          <i />
          Expediente
        </span>
        <span>
          <i />
          Sem leitura
        </span>
      </div>
      {res === "hour" && (
        <p>
          Gráficos por minuto para preservar as lacunas. A tabela e o CSV usam
          médias horárias. Quando a tarifa muda na mesma hora, a tabela mostra
          os valores na ordem de aplicação.
        </p>
      )}
      {res === "hour" && !detail.data ? (
        <p role="status">
          {detail.isError
            ? "Falha ao carregar os gráficos por minuto."
            : "Buscando minutos…"}
        </p>
      ) : (
        (["power_avg_w", "temperature_c", "humidity_pct"] as const).map(
          (key, i) => {
            const unit = ["W", "°C", "%"][i],
              label = ["Potência", "Temperatura", "Umidade"][i];
            const values = chart.map((p) => p[key] ?? 0);
            const max = Math.max(...values, [1500, 35, 100][i]);
            return (
              <div key={key}>
                <h3>
                  {label} · {unit}{" "}
                  <small>
                    até {num(max, 1)} {unit}
                  </small>
                </h3>
                <EnergyChart
                  label={label}
                  unit={unit}
                  max={max}
                  min={Math.min(0, ...values)}
                  height={120}
                  color={colors[i]}
                  samples={chart.map((p) => [p.at, p[key], +p.open])}
                />
              </div>
            );
          },
        )
      )}
      <div
        className="scroll"
        role="region"
        aria-label="Tabela de leituras"
        tabIndex={0}
      >
        <table>
          <caption>Leituras · America/Fortaleza</caption>
          <thead>
            <tr>
              {[
                "Início",
                "Potência",
                "Temperatura",
                "Umidade",
                "Tarifa (R$/kWh)",
                "Cobertura",
              ].map((t) => (
                <th key={t}>{t}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {a.slice(page * 30, page * 30 + 30).map((p) => (
              <tr key={p.at}>
                <td>{stamp(p.at)}</td>
                <td>{power(p.power_avg_w)}</td>
                <td>
                  {p.temperature_c === null
                    ? "Sem leitura"
                    : num(p.temperature_c) + " °C"}
                </td>
                <td>
                  {p.humidity_pct === null
                    ? "Sem leitura"
                    : num(p.humidity_pct) + "%"}
                </td>
                <td>{(p.rates ?? [p.rate]).map(tariff).join(" / ")}</td>
                <td>
                  {p.valid}/{p.expected}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager page={page} set={set} more={(page + 1) * 30 < a.length} />
    </section>
  );
}
function Pager({
  page,
  set,
  more,
}: {
  page: number;
  set: (n: number) => void;
  more: boolean;
}) {
  return (
    <div className="actions">
      <button disabled={!page} onClick={() => set(page - 1)}>
        Anterior
      </button>
      {page + 1}
      <button disabled={!more} onClick={() => set(page + 1)}>
        Próxima
      </button>
    </div>
  );
}

import { login } from "./login";
function App({ identity }: { identity: Awaited<ReturnType<typeof login>> }) {
  const { pathname: path, search } = useLocation(),
    [params, update] = useSearchParams();
  const [selected, open] = useState<Alert | null>(null);
  const [role, switchRole] = useState<Role>(
    identity?.role ??
      (sessionStorage.role === "reader" ? "reader" : "operator"),
  );
  const center = useCenter(!identity && params.get("mf") === "1");
  const day = params.get("day") || "2027-01-05",
    run = /^[\w-]{1,60}$/.test(params.get("run") ?? "")
      ? params.get("run")!
      : "demo-42";
  const start = Date.parse(
    (day === "week"
      ? "2027-01-04"
      : /^2027-01-(0[4-9]|10)$/.test(day)
        ? day
        : "2027-01-05") + "T03:00:00Z",
  );
  const query = new URLSearchParams({
    run_id: run,
    from: new Date(start).toISOString(),
    to: new Date(start + 86400000 * (day === "week" ? 7 : 1)).toISOString(),
    ...(params.get("building") === "all" ? {} : { building: "Bloco 1" }),
  }).toString();
  const overview = useData<Overview>("overview?" + query, role, true);
  const d = overview.data,
    id = path.split("/")[2];
  const title = id
    ? "Sala " + id
    : (nav.find((v) => v[0] === path)?.[1] ?? "Visão geral");
  function set(key: string, value: string) {
    const p = new URLSearchParams(params);
    if (value) p.set(key, value);
    else p.delete(key);
    update(p);
  }
  return (
    <>
      <header>
        <div className="wrap">
          <Link className="brand" to={"/overview" + search}>
            <svg width="33" height="36" viewBox="0 0 36 36" aria-hidden="true">
              <path fill="#6aebc4" d="M16 2h16L20 15h11L9 35l6-15H4Z" />
              <path
                fill="#102f37"
                d="M6 16h9l3-5 2 9 3-4h10v2h-9l-5 7-2-8-1 1H6Z"
              />
            </svg>
            EnergyFlow
          </Link>
          <nav>
            {nav.map(([url, name, Icon]) => (
              <Link
                key={url}
                aria-current={
                  title === name || (url === "/overview" && !!id)
                    ? "page"
                    : undefined
                }
                to={url + search}
              >
                <Icon />
                {name}
              </Link>
            ))}
          </nav>
          {identity ? (
            <button className="profile text" onClick={identity.logout}>
              Sair · {role === "operator" ? "Operador" : "Visitante"}
            </button>
          ) : (
            <label className="profile">
              <UserRound />
              {role === "operator" ? "Operador" : "Visitante"}
              <ChevronDown />
              <select
                value={role}
                aria-label="Perfil de demonstração"
                onChange={(e) => {
                  sessionStorage.role = e.target.value;
                  switchRole(e.target.value as Role);
                  open(null);
                }}
              >
                <option value="operator">Operador</option>
                <option value="reader">Visitante</option>
              </select>
            </label>
          )}
        </div>
      </header>
      <main className="wrap">
        <div className="top">
          <div>
            <div className="title">
              <h1>{title}</h1>
              <span className="badge">
                <Radio />
                Dados simulados
              </span>
            </div>
            <div className="subtitle">
              {d
                ? "Atualizado às " + time(d.updated) + " · America/Fortaleza"
                : "Conectando ao campus…"}
              <button
                aria-label="Atualizar dados"
                onClick={() => client.invalidateQueries()}
              >
                <RefreshCw />
              </button>
            </div>
          </div>
          <div className="actions">
            <label className="building">
              <Building2 />
              {params.get("building") === "all" ? "Todos" : "Bloco 1"}
              <ChevronDown />
              <select
                aria-label="Prédio"
                value={params.get("building") === "all" ? "all" : "1"}
                onChange={(e) => set("building", e.target.value)}
              >
                <option value="1">Bloco 1</option>
                <option value="all">Todos os prédios</option>
              </select>
            </label>
            <DateRangePicker day={day} onChange={(v) => set("day", v)} />
          </div>
        </div>
        {center.warning}
        {overview.isError && (
          <p role="alert">
            <TriangleAlert /> Falha de conexão.{" "}
            {d
              ? "Última atualização às " + time(d.updated)
              : "Consulte a simulação."}{" "}
            <button onClick={() => overview.refetch()}>Tentar novamente</button>
          </p>
        )}
        {path === "/alerts" ? (
          center.render({
            version: 1,
            query,
            role,
            open,
            set,
            filters: params,
            request: api,
          })
        ) : path === "/settings" ? (
          <Settings {...{ role, run }} />
        ) : path === "/demo" ? (
          <Demo
            {...{ role, run }}
            select={(v) => {
              const p = new URLSearchParams(params);
              p.set("run", v);
              p.set("day", "2027-01-05");
              update(p);
            }}
          />
        ) : path.startsWith("/rooms/") ? (
          <Details key={query + id} {...{ query, id, role, search }} />
        ) : d ? (
          <Dashboard data={d} open={open} search={search} />
        ) : (
          !overview.isError && <p role="status">Carregando leituras…</p>
        )}
        {selected && (
          <Evidence
            alert={selected}
            role={role}
            run={run}
            close={() => open(null)}
          />
        )}
      </main>
    </>
  );
}
const root = createRoot(document.getElementById("root")!);
login()
  .then((identity) =>
    root.render(
      <QueryClientProvider client={client}>
        <BrowserRouter>
          <App identity={identity} />
        </BrowserRouter>
      </QueryClientProvider>,
    ),
  )
  .catch(() =>
    root.render(
      <main className="wrap">
        <h2>Não foi possível iniciar a sessão.</h2>
        <button onClick={() => location.reload()}>Tentar novamente</button>
      </main>,
    ),
  );
