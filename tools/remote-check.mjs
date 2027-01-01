import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ baseURL: "http://127.0.0.1:3100" });
  page.setDefaultTimeout(12000);
  page.on("pageerror", (e) => console.log(e.message.slice(0, 140)));
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 160));
  });
  if (process.argv.includes("--offline")) {
    await page.goto("/overview?mf=1");
    await page.getByText("Tentar novamente").waitFor();
    assert.ok(await page.locator(".focus").isVisible());
    await page.locator("a.roomrow").first().click();
    await page.getByText("CSV").waitFor();
    await page.getByText("Tentar novamente").click();
    await page.getByText("Tentar novamente").waitFor();
  } else {
    await page.goto("/alerts?mf=1&room=B");
    await page.locator("[data-remote] .event").waitFor();
    assert.match(await page.locator(".event").first().innerText(), /Sala B/);
  }
  console.log("Isolamento OK");
} finally {
  await browser.close();
}
