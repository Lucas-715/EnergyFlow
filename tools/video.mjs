import { chromium } from "@playwright/test";
import { readFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
const origin = process.env.FLOW_TEST_URL || "http://127.0.0.1:3100";
const result = JSON.parse(
  execFileSync(
    process.execPath,
    [
      "node_modules/jest/bin/jest.js",
      "--runInBand",
      "--json",
      "apps/bff/energy.spec.ts",
    ],
    { encoding: "utf8" },
  ),
);
if (!result.success) throw Error("Teste não aprovado");
const size = { width: 1440, height: 1180 };
mkdirSync(".local/videos", { recursive: true });
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: size,
  recordVideo: { dir: ".local/videos", size },
});
const page = await context.newPage();
page.setDefaultTimeout(20000);
const file = page.video();
try {
  await page.goto(origin + "/overview?day=2027-01-05");
  await page.locator(".focus").waitFor();
  const zero = performance.now();
  const at = (seconds) =>
    wait(Math.max(0, zero + seconds * 1000 - performance.now()));
  async function text(message) {
    await page.evaluate((note) => {
      const caption =
        document.getElementById("caption") || document.createElement("div");
      caption.id = "caption";
      caption.style.cssText =
        "position:fixed;bottom:0;left:0;right:0;background:#102f37;color:white;font:500 21px Inter Variable,Arial,sans-serif;padding:26px 90px;text-align:center;z-index:100";
      caption.textContent = note;
      document.body.append(caption);
    }, message);
  }
  await text(
    "Campus fictício · 5 de janeiro de 2027. O expediente termina às 18h em Fortaleza.",
  );
  await at(14);
  await page.getByText("Dia inteiro").click();
  await text(
    "Cada leitura mede a potência média de um minuto. A faixa cinza marca o expediente.",
  );
  await at(30);
  await page.getByText("15h – 21h").click();
  await text(
    "A para às 18h. B mantém 1.500 W até as 20h e registra o dobro da energia no dia.",
  );
  await at(45);
  await page.locator(".event").first().click();
  await at(57);
  await page.keyboard.press("Escape");
  await text(
    "São 3 kWh adicionais a R$ 0,90 por kWh. Os R$ 2,70 são um valor a investigar.",
  );
  await at(70);
  await page.locator("a.roomrow").last().click();
  await page.getByText("17h – 18h").click();
  await text(
    "Sala C · Das 17h às 18h há apenas 50 leituras em 60 minutos. Cobertura de 83,33%.",
  );
  await at(86);
  await page.getByRole("table").scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollTo(0, 900));
  await text(
    "Os dez minutos ausentes são uma lacuna. Um zero medido indicaria outra situação.",
  );
  await at(100);
  await page.goto(origin + "/overview?day=2027-01-05");
  await page.locator(".focus").waitFor();
  await text(
    "A medição de 0 W às 23h59 é válida. Um período sem leitura tem cobertura parcial.",
  );
  await at(110);
  await page.getByRole("link", { name: "Simulação" }).click();
  await page.getByText("Reenviar lote de B").click();
  await page.getByText(/20 leituras repetidas/).waitFor();
  await text(
    "Reenvio de vinte eventos com o mesmo identificador. Nenhuma nova leitura foi gravada.",
  );
  await at(123);
  await page.getByRole("link", { name: "Visão geral" }).click();
  await text(
    "O consumo de B continua em 6 kWh. O histórico original foi preservado.",
  );
  await at(134);
  await page.setContent(
    '<main style="padding:80px;font:22px Inter,Arial;color:#183840"><h1>Teste local · Jest</h1><pre style="background:#edf5f4;padding:36px;white-space:pre-wrap"></pre><h2></h2></main>',
  );
  await page
    .locator("pre")
    .evaluate(
      (el, t) => (el.textContent = t),
      readFileSync("apps/bff/energy.spec.ts", "utf8"),
    );
  await page
    .locator("h2")
    .evaluate(
      (el, n) =>
        (el.textContent = n + " de " + n + " teste aprovado · 3 kWh e R$ 2,70"),
      result.numPassedTests,
    );
  await text(
    "O cálculo é testado antes e depois da duplicação da última amostra.",
  );
  await at(150);
  await page.goto(origin + "/overview?day=2027-01-05");
  await text(
    "Uma consulta ao BFF reúne as três salas. O PostgreSQL protege a unicidade por evento e por minuto.",
  );
  await at(165);
  await text(
    "Um piloto exigiria adaptação de sensores e conferência com um medidor. Aqui todos os dados são simulados.",
  );
  await at(180);
} finally {
  await context.close();
  console.log(await file.path());
  await browser.close();
}
