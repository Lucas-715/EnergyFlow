import { test, expect } from "@playwright/test";
for (const width of [1440, 768, 360])
  test("operação, teclado e exportação " + width, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.setViewportSize({ width, height: 950 });
    await page.goto("/overview?day=2027-01-05");
    const event = page.locator(".event").first();
    await expect(event).toContainText("Sala B", { timeout: 60000 });
    await expect(page.locator(".focus")).toContainText("2,70");
    await expect(page.locator(".comparison")).toContainText("5,40");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await page.screenshot({
      path: "test-results/painel-" + width + ".png",
      fullPage: true,
    });
    await event.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(event).toBeFocused();
    await page.getByLabel("Prédio").selectOption("all");
    await page.getByText("Dia inteiro").click();
    await page.getByLabel("Próximo dia").click();
    await page.reload();
    await expect(page.getByText("Dia inteiro")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.getByLabel("Prédio")).toHaveValue("all");
    await expect(page.getByLabel("Período")).toHaveValue("2027-01-06");
    await page.getByLabel("Dia anterior").click();
    await page.locator("a.roomrow").last().click();
    await page.getByRole("button", { name: "17h – 18h" }).click();
    await expect(page.locator(".coverage")).toContainText("83,33%");
    await page.reload();
    await expect(page.locator(".coverage")).toContainText("83,33%");
    await expect(page.getByRole("table")).toContainText("Sem leitura");
    const tableArea = page.getByRole("region", { name: "Tabela de leituras" });
    await tableArea.focus();
    await expect(tableArea).toBeFocused();
    if (width === 360) {
      await page.keyboard.press("ArrowRight");
      await expect
        .poll(() => tableArea.evaluate((el) => el.scrollLeft))
        .toBeGreaterThan(0);
    }
    await page.getByLabel("Resolução").selectOption("hour");
    await expect(page.locator("tbody tr")).toHaveCount(1);
    await expect(page.locator(".ticks").first()).toContainText("18:00");
    await expect(page.locator(".chart title")).toHaveCount(3);
    await expect(page.locator("tbody")).toContainText("50/60");
    await page.getByLabel("Resolução").selectOption("minute");
    await expect(page.getByRole("table")).toContainText("Sem leitura");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    const download = page.waitForEvent("download");
    await page.getByText("CSV").click();
    expect((await download).suggestedFilename()).toBe("sala-C.csv");
    await page.getByLabel("Perfil de demonstração").selectOption("reader");
    await page.getByRole("link", { name: "Ocorrências", exact: true }).click();
    await page.getByLabel("Tipo").selectOption("extra");
    await page.locator(".event").first().click();
    await expect(page.getByRole("dialog")).toContainText("Apenas consulta");
    expect(errors).toEqual([]);
  });
test("mantém o último valor e recupera a consulta", async ({ page }) => {
  await page.goto("/overview");
  await expect(page.locator(".focus")).toBeVisible();
  await page.route("**/overview?*", (r) => r.abort());
  await page.getByLabel("Atualizar dados").click();
  await expect(page.getByRole("alert")).toContainText("Última atualização");
  await expect(page.locator(".focus")).toContainText("2,70");
  await page.unrouteAll();
  await page.getByText("Tentar novamente").click();
  await expect(page.getByRole("alert")).toHaveCount(0);
});
test("visitante e operador, configurações e reenvio", async ({ page }) => {
  await page.goto("/settings");
  const rate = page.getByLabel("Tarifa em R$/kWh");
  await rate.fill("-1");
  expect(await rate.evaluate((i: HTMLInputElement) => i.checkValidity())).toBe(
    false,
  );
  await page.getByLabel("Segunda").fill("10:00-12:00, 11:00-18:00");
  await rate.fill("0.9");
  await page.getByText("Salvar vigência").click();
  await expect(page.getByRole("status")).toContainText("sobrepostos");
  await page.getByRole("link", { name: "Simulação" }).click();
  await page.getByText("Reenviar lote de B").click();
  await expect(page.getByRole("status")).toContainText("20 leituras repetidas");
});
test("reinicia sem apagar, acelera, pausa e registra resolução", async ({
  page,
}) => {
  await page.goto("/demo");
  await page.getByText("Iniciar nova execução").click();
  await expect(page.getByText(/Pausado · Semente/)).toBeVisible({
    timeout: 60000,
  });
  await expect(page).toHaveURL(/run=/);
  const run = new URL(page.url()).searchParams.get("run");
  await page.getByRole("button", { name: "10 min/s" }).click();
  await expect(page.getByText(/10 min por ciclo/)).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /05\/01\/2027 · 16:[1-5]/ }),
  ).toBeVisible();
  await page.getByText("Pausar").click();
  await expect(page.getByText(/Pausado · Semente/)).toBeVisible();
  await page.getByText("Avançar 4 horas").click();
  await expect(
    page.getByRole("heading", { name: /05\/01\/2027 · 20:/ }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Ocorrências", exact: true }).click();
  expect(new URL(page.url()).searchParams.get("run")).toBe(run);
  const item = page.locator(".event").filter({ hasText: "Sala B" });
  await item.click();
  await page.getByRole("button", { name: "Reconhecer" }).click();
  await expect(item).toContainText("Reconhecida");
  await item.click();
  await expect(
    page.getByRole("button", { name: "Encerrar", exact: true }),
  ).toBeDisabled();
  await page.getByRole("textbox").fill("Atividade extraordinária");
  await page.getByRole("button", { name: "Encerrar", exact: true }).click();
  await expect(item).toContainText("Encerrada");
  await page.reload();
  await item.click();
  await expect(page.getByRole("dialog")).toContainText(
    "Atividade extraordinária",
  );
});

test("aplica duas tarifas na mesma hora sem alterar a referência", async ({
  page,
}) => {
  await page.goto("/demo");
  await page.getByText("Iniciar nova execução").click();
  await expect(page.getByText(/Pausado · Semente/)).toBeVisible({
    timeout: 60000,
  });
  const run = new URL(page.url()).searchParams.get("run");
  expect(run).toBeTruthy();
  await page.getByText("Avançar 4 horas").click();
  await expect(
    page.getByRole("heading", { name: /05\/01\/2027 · 20:00/ }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Configurações" }).click();
  await page.getByLabel("Início em Fortaleza").fill("2027-01-05T17:30");
  await page.getByLabel("Tarifa em R$/kWh").fill("1.1234");
  await page.getByText("Salvar vigência").click();
  await expect(page.getByRole("status")).toContainText("Vigência salva");
  await page.goto("/rooms/B?run=" + run);
  await page.getByText("17h – 18h").click();
  await page.getByLabel("Resolução").selectOption("hour");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("tbody")).toContainText("0,90 / 1,1234");
  await expect(page.locator(".detail h2")).toContainText("1,52");
  await page.goto("/rooms/B");
  await expect(page.locator(".detail h2")).toContainText("5,40");
});
