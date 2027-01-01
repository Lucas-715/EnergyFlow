import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
const local =
  process.platform === "win32"
    ? ".venv/Scripts/python.exe"
    : ".venv/bin/python";
const result = spawnSync(
  existsSync(local) ? local : "python",
  ["-m", "pytest", "tools/simulator", "-q"],
  { stdio: "inherit" },
);
process.exitCode = result.status ?? 1;
