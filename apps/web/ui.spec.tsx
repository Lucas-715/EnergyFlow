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
