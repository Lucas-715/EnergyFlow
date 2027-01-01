import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const auth = JSON.parse(readFileSync(".local/access.json"));
const url = process.env.FLOW_TEST_URL || "http://127.0.0.1:3430";
const browser = await chromium.launch();
try {
  for (const name of ["reader", "operator"]) {
    const page = await browser.newPage();
    const remotes = [];
    page.on("request", (req) => {
      if (new URL(req.url()).port === "4174") remotes.push(req.url());
    });
    await page.goto(url + "/overview?mf=1");
    await page.locator("#username").waitFor({ timeout: 15000 });
    assert.equal(
      new URL(page.url()).searchParams.get("code_challenge_method"),
      "S256",
    );
    await page.locator("#username").fill(name);
    await page.locator("#password").fill(auth[name]);
    await page.locator("#kc-login").click();
    await page.locator(".focus").waitFor({ timeout: 15000 });
    await page.locator(".event").filter({ hasText: "Aberta" }).first().click();
    await page.getByRole("dialog").waitFor();
    assert.equal(
      await page.getByText("Reconhecer", { exact: true }).isVisible(),
      name === "operator",
    );
    console.log(name, "OK");
    assert.deepEqual(remotes, []);
    await page.close();
  }
  const token = await fetch(
    "http://127.0.0.1:8180/realms/energyflow/protocol/openid-connect/token",
    {
      method: "POST",
      body: new URLSearchParams({
        grant_type: "client_credentials",
        client_id: "energyflow-ingest",
        client_secret: auth.ingest,
      }),
    },
  ).then((r) => r.json());
  assert.ok(token.access_token);
  const headers = {
    authorization: "Bearer " + token.access_token,
    "content-type": "application/json",
  };
  assert.equal((await fetch(url + "/api/v1/rooms", { headers })).status, 403);
  assert.equal(
    (
      await fetch(url + "/api/v1/readings/batch", {
        headers,
        method: "POST",
        body: "[{}]",
      })
    ).status,
    201,
  );
  assert.equal(
    (
      await fetch(url + "/api/v1/rooms", {
        headers: { "x-demo-role": "operator" },
      })
    ).status,
    401,
  );
  console.log("serviço e isolamento de perfis OK");
} finally {
  await browser.close();
}
