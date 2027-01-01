import { existsSync, unlinkSync } from "node:fs";
import { resolve } from "node:path";
const command = process.argv[2] || "demo";
const port = Number(process.env.PORT || 3100);
if (!Number.isInteger(port) || port < 1024 || port > 65535)
  throw Error("Porta inválida");
const base = "http://127.0.0.1:" + port;
const control = ".local/server-" + port;
const active = await fetch(base + "/api/v1/health", {
  signal: AbortSignal.timeout(4000),
}).catch(() => null);
if (command === "down") {
  if (!existsSync(control))
    throw Error("Não há processo de demonstração gerenciado nesta porta");
  unlinkSync(control);
  console.log("Parada solicitada ao BFF local.");
} else if (command === "reset-demo") {
  const res = await fetch(base + "/api/v1/demo/runs", {
    method: "POST",
    headers: { "x-demo-role": "operator", "content-type": "application/json" },
    body: "{}",
  });
  if (!res.ok)
    throw Error(
      "Inicie o perfil leve. No completo, crie a execução pela tela Simulação.",
    );
  console.log(base + "/overview?run=" + (await res.json()).id);
} else if (active?.ok) {
  const state = await active.json();
  if (!state.ready || !state.simulated || state.local !== (command !== "full"))
    throw Error("Outro perfil está ativo. Encerre-o antes da troca de perfil.");
  console.log("Servidor em execução em " + base + "/overview");
} else {
  if (active) throw Error("Porta em uso ou carga em andamento.");
  const python =
    process.platform === "win32"
      ? ".venv/Scripts/python.exe"
      : ".venv/bin/python";
  if (existsSync(python)) process.env.PYTHON = resolve(python);
  if (command === "full") {
    if (!process.env.DATABASE_URL) throw Error("Configure DATABASE_URL");
    process.env.FLOW_LOCAL = "0";
    process.env.FLOW_DEMO = "1";
  } else process.env.FLOW_LOCAL = "1";
  console.log(
    command === "full"
      ? "Login pelo Keycloak local."
      : "Escolha Operador ou Visitante no cabeçalho.",
  );
  await import("../dist/apps/bff/main.js");
}
