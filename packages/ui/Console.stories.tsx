import { useState } from "react";
import {
  AlertPanel,
  CoverageBadge,
  DateRangePicker,
  EnergyChart,
  RoomCard,
} from "./index";
import type { Room, Alert } from "../contracts";
export default { title: "EnergyFlow/Operação" };
const start = Date.UTC(2027, 0, 5, 20);
const sample: Room = {
  id: "C",
  expected: 60,
  valid: 50,
  temperatureValid: 50,
  humidityValid: 50,
  coverage: 50 / 60,
  kwh: 0.75,
  cost: 0.675,
  alerts: 1,
  rates: ["0.9"],
  last: start,
  power: 0,
  timeline: [],
};
const item: Alert = {
  id: 1,
  room: "C",
  kind: "offline",
  version: 1,
  state: "open",
  evidence: {
    minutes: 10,
    start,
    end: start + 600000,
    trigger: start + 300000,
    kwh: null,
    cost: null,
  },
  history: [],
};
export const RoomCardNormal = () => (
  <RoomCard room={{ ...sample, id: "A", valid: 60 }} href="/rooms/A" />
);
export const LeituraAtrasada = () => (
  <>
    <p>Última atualização às 17h. Leitura atrasada.</p>
    <RoomCard room={sample} href="/rooms/C" />
  </>
);
export const CoverageBadgeParcial = () => <CoverageBadge {...sample} />;
export const SemDados = () => (
  <RoomCard
    room={{
      ...sample,
      last: null,
      power: null,
      kwh: null,
      cost: null,
      valid: 0,
    }}
    href="/rooms/C"
  />
);
export const EnergyChartLacuna = () => (
  <EnergyChart
    height={150}
    label="Sala C"
    samples={Array.from({ length: 60 }, (_, i) => [
      start + i * 60000,
      i < 10 ? null : i < 50 ? 900 : 0,
      1,
    ])}
    max={1500}
  />
);
export const AlertPanelVisitante = () => {
  const [visible, set] = useState(false);
  return (
    <>
      <AlertPanel alert={item} onOpen={() => set(!visible)} />
      {visible && <p>Somente consulta. Sem comunicação por 10 min.</p>}
    </>
  );
};
export const DateRangePickerSemana = () => {
  const [day, set] = useState("2027-01-05");
  return <DateRangePicker day={day} onChange={set} />;
};
export const Carregando = () => <p role="status">Carregando leituras…</p>;
export const Erro = () => (
  <p role="alert">Sem conexão. Última atualização às 17h.</p>
);
