import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  timeout: 90000,
  workers: 1,
  expect: { timeout: 12000 },
  use: {
    baseURL: process.env.FLOW_TEST_URL || "http://127.0.0.1:3420",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: process.env.FLOW_TEST_URL
    ? undefined
    : {
        command: "node dist/apps/bff/main.js",
        url: "http://127.0.0.1:3420/api/v1/health",
        timeout: 120000,
        env: {
          ...process.env,
          FLOW_LOCAL: "1",
          PORT: "3420",
          FLOW_DB: "memory://",
          DATABASE_URL: "",
          NODE_ENV: "test",
        },
      },
});
