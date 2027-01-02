import { useId, useState } from "react";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  WifiOff,
  Clock3,
  Activity,
  CalendarDays,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import type { Room, Sample, Alert } from "../contracts";
const tariffFormat = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
});
export const tariff = (raw: string) => tariffFormat.format(Number(raw));
export const money = (x: number | null) =>
  x === null
    ? "—"
    : x.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const num = (x: number | null, digits = 2) =>
  x === null
    ? "—"
    : x.toLocaleString("pt-BR", {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      });
export const power = (x: number | null) =>
  x === null ? "Sem leitura" : num(x, 0) + " W";
export const time = (n: number | string) =>
  new Date(n).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Fortaleza",
  });
export const stamp = (n: number | string) =>
  new Date(n).toLocaleDateString("pt-BR", { timeZone: "America/Fortaleza" }) +
  " · " +
  time(n);
export const names = {
  extra: "Fora do expediente",
  offline: "Sem comunicação",
  atypical: "Consumo atípico",
};
export const states = {
  open: "Aberta",
  ack: "Reconhecida",
  closed: "Encerrada",
};
export function CoverageBadge({
  valid,
  expected,
}: {
  valid: number;
  expected: number;
}) {
  const full = expected === valid && !!expected;
  return (
    <span
      className={"coverage " + (full ? "good" : "warn")}
      title={valid + " de " + expected + " minutos"}
    >
      {full ? <CheckCircle2 /> : <AlertTriangle />}
      {expected
        ? num((valid * 100) / expected, full ? 0 : 2) + "%"
        : "Sem previsão"}
    </span>
  );
}
export function DateRangePicker({
  day,
  onChange,
}: {
  day: string;
  onChange: (day: string) => void;
}) {
  const week = day === "week";
  function step(n: number) {
    onChange(
      new Date(Date.parse(day) + n * 86400000).toISOString().slice(0, 10),
    );
  }
  return (
    <div className="date">
      <button
        type="button"
        aria-label="Dia anterior"
        disabled={week || day === "2027-01-04"}
        onClick={() => step(-1)}
      >
        <ChevronLeft />
      </button>
      <label>
        <CalendarDays />
        {week ? "04 – 10 jan. 2027" : day.slice(-2) + " jan. 2027"}
        <select
          aria-label="Período"
          value={day}
          onChange={(e) => onChange(e.target.value)}
        >
          {Array.from({ length: 7 }, (_, i) => (
            <option key={i} value={"2027-01-" + String(i + 4).padStart(2, "0")}>
              {i + 4} de janeiro
            </option>
          ))}
          <option value="week">Semana inteira</option>
        </select>
      </label>
      <button
        type="button"
        disabled={week || day === "2027-01-10"}
        aria-label="Próximo dia"
        onClick={() => step(1)}
      >
        <ChevronRight />
      </button>
    </div>
  );
}
export function RoomCard({ room, href }: { room: Room; href: string }) {
  return (
    <a className="roomrow" href={href}>
      <strong>
        <i className={"dot " + room.id} />
        Sala {room.id}
      </strong>
      <span>
        <b>{num(room.kwh)}</b> kWh
      </span>
      <span>{money(room.cost)}</span>
      <CoverageBadge {...room} />
      <span>
        {power(room.power)} <small>{room.last ? time(room.last) : ""}</small>
      </span>
      <ArrowUpRight />
    </a>
  );
}
export function AlertPanel({
  alert: a,
  onOpen,
}: {
  alert: Alert;
  onOpen: () => void;
}) {
  const e = a.evidence,
    offline = a.kind === "offline";
  return (
    <button className="event" onClick={onOpen}>
      <span className={"symbol " + a.kind}>
        {offline ? <WifiOff /> : a.kind === "extra" ? <Clock3 /> : <Activity />}
      </span>
      <span className="eventbody">
        <strong>
          Sala {a.room} <span>·</span> {names[a.kind]}
        </strong>
        <small>
          {time(e.start)} – {e.end ? time(e.end) : "agora"} ·{" "}
          {e.minutes % 60 === 0 ? e.minutes / 60 + " h" : e.minutes + " min"}
        </small>
        {offline ? (
          <span>{e.minutes} min sem leituras</span>
        ) : (
          <span>
            <b>{money(e.cost)}</b> · {num(e.kwh)} kWh
          </span>
        )}
        <small>
          {e.end ? "Condição finalizada" : "Condição ativa"} · {states[a.state]}
        </small>
      </span>
      <ChevronRight />
    </button>
  );
}
export function EnergyChart({
  samples,
  label,
  unit = "W",
  max,
  min = 0,
  color = "#008576",
  height = 86,
  axis = true,
}: {
  samples: Sample[];
  label: string;
  unit?: string;
  max: number;
  min?: number;
  color?: string;
  height?: number;
  axis?: boolean;
}) {
  const id = useId();
  const [cursor, setCursor] = useState<number | null>(null);
  const len = samples.length;
  if (!len) return <p>Sem minutos observáveis neste período.</p>;
  const w = 1000 / len,
    y = (n: number) => height - 5 - ((n - min) / (max - min)) * (height - 15);
  const lines: string[] = [],
    background = [],
    gaps = [];
  for (let i = 0; i < len;) {
    const open = samples[i][2];
    let j = i + 1;
    while (j < len && samples[j][2] === open) j++;
    if (open)
      background.push(
        <rect
          key={i}
          x={i * w}
          width={(j - i) * w}
          height={height}
          fill="#eff4f7"
        />,
      );
    i = j;
  }
  for (let i = 0; i < len;) {
    let j = i;
    if (samples[i][1] === null) {
      while (j < len && samples[j][1] === null) j++;
      const width = Math.max(6, (j - i) * w);
      gaps.push(
        <rect
          key={i}
          x={i * w}
          width={width}
          height={height}
          fill={`url(#${id})`}
        >
          <title>Sem leitura</title>
        </rect>,
      );
    } else {
      let path = "M" + i * w + " " + y(samples[i][1]!);
      while (j < len && samples[j][1] !== null) {
        const val = samples[j][1]!;
        if (j !== i) path += "V" + y(val);
        while (j < len && samples[j][1] === val) j++;
        path += "H" + j * w;
      }
      lines.push(path);
    }
    i = j;
  }
  const current = cursor === null ? null : samples[Math.min(cursor, len - 1)];
  const ticks = len > 1440 ? 7 : len >= 360 ? 6 : 4;
  return (
    <div className="chart" role="group" aria-label={label}>
      <svg
        role="img"
        aria-label={
          label +
          " em " +
          unit +
          (gaps.length ? " com lacuna, consulte os dados" : "")
        }
        viewBox={"0 0 1000 " + height}
        height={height}
        preserveAspectRatio="none"
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setCursor(
            Math.floor((Math.max(0, e.clientX - r.left) / r.width) * len),
          );
        }}
        onPointerLeave={() => setCursor(null)}
      >
        <defs>
          <pattern width="7" height="7" patternUnits="userSpaceOnUse" id={id}>
            <rect width="7" height="7" fill="#fce6cc" />
            <path d="M0 7L7 0" stroke="#b8660b" strokeWidth="2" />
          </pattern>
        </defs>
        {background}
        {Array.from({ length: ticks + 1 }, (_, i) => (
          <line
            key={i}
            x1={(1000 * i) / ticks}
            x2={(1000 * i) / ticks}
            y2={height}
            stroke="#cbd8dc"
            strokeDasharray="3 4"
          />
        ))}
        {lines.map((d, i) => (
          <g key={i}>
            <path
              d={d + "v" + height + "H" + d.slice(1, d.indexOf(" ")) + "Z"}
              fill={color}
              opacity=".15"
            />
            <path
              d={d}
              fill="none"
              stroke={color}
              strokeWidth="2.5"
              vectorEffect="non-scaling-stroke"
            />
          </g>
        ))}
        {gaps}
        {current && (
          <line
            x1={cursor! * w}
            x2={cursor! * w}
            y2={height}
            stroke="#15353c"
          />
        )}
      </svg>
      {current && (
        <output style={{ left: Math.min(70, (cursor! / len) * 100) + "%" }}>
          {time(current[0])} ·{" "}
          {current[1] === null
            ? "Sem leitura"
            : num(current[1], unit === "W" ? 0 : 1) + " " + unit}
        </output>
      )}
      {axis && (
        <div className="ticks">
          {Array.from({ length: ticks + 1 }, (_, i) => {
            const n = samples[0][0] + Math.round((i * len) / ticks) * 60000;
            return (
              <span key={i}>
                {len > 1440 ? stamp(n).slice(0, 2) + "/01" : time(n)}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
