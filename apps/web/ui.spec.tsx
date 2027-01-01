/** @jest-environment jsdom */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { power, CoverageBadge, DateRangePicker } from "../../packages/ui";
test("zero e ausência não são equivalentes", () => {
  expect(power(0)).toBe("0 W");
  expect(power(null)).toBe("Sem leitura");
  render(<CoverageBadge expected={60} valid={50} />);
  expect(screen.getByText(/83,33/)).toBeTruthy();
});
test("teclado avança o recorte de data", async () => {
  const change = jest.fn();
  render(<DateRangePicker day="2027-01-05" onChange={change} />);
  screen.getByRole("button", { name: "Próximo dia" }).focus();
  await userEvent.keyboard("{Enter}");
  expect(change).toHaveBeenCalledWith("2027-01-06");
});

import { EnergyChart, AlertPanel, RoomCard } from "../../packages/ui";
import { QueryClient } from "@tanstack/react-query";
test("lacuna aparece interrompida e tem alternativa textual", () => {
  const { container } = render(
    <EnergyChart
      label="Potência"
      samples={[
        [0, 0, 1],
        [60000, null, 1],
        [120000, 1500, 0],
      ]}
      max={1500}
    />,
  );
  expect(screen.getByRole("img", { name: /com lacuna/ })).toBeTruthy();
  expect(container.querySelectorAll("g")).toHaveLength(2);
});
test("ação abre evidências por teclado", async () => {
  const open = jest.fn();
  render(
    <AlertPanel
      alert={{
        id: 1,
        room: "C",
        state: "open",
        kind: "offline",
        version: 1,
        history: [],
        evidence: {
          start: 0,
          end: 600000,
          minutes: 10,
          trigger: 300000,
          kwh: null,
          cost: null,
        },
      }}
      onOpen={open}
    />,
  );
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  expect(open).toHaveBeenCalledTimes(1);
});
test("cartão preserva última potência zero e cobertura incompleta", () => {
  render(
    <RoomCard
      room={{
        id: "B",
        kwh: 0,
        cost: 0,
        coverage: 0.5,
        valid: 2,
        expected: 4,
        humidityValid: 1,
        temperatureValid: 1,
        last: 60000,
        power: 0,
        alerts: 0,
        rates: ["0.9"],
        timeline: [],
      }}
      href="/rooms/B"
    />,
  );
  expect(screen.getByRole("link").textContent).toMatch(/50,00%.*0 W/);
});
test("cancelamento entrega AbortSignal e erro de atualização preserva cache", async () => {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  const queryKey = ["reader", "A"];
  qc.setQueryData(queryKey, 42);
  const aborted = jest.fn();
  const refresh = qc.fetchQuery({
    queryKey,
    queryFn: ({ signal }) =>
      new Promise((_ok, fail) =>
        signal.addEventListener("abort", () => {
          aborted();
          fail(Error("cancelada"));
        }),
      ),
  });
  await qc.cancelQueries({ queryKey });
  expect(aborted).toHaveBeenCalledTimes(1);
  await expect(refresh).resolves.toBe(42);
  await expect(
    qc.fetchQuery({
      queryKey,
      queryFn: async () => {
        throw Error("sem conexão");
      },
    }),
  ).rejects.toThrow("sem conexão");
  expect(qc.getQueryData(queryKey)).toBe(42);
});
