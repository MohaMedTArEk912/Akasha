import { spawnSync } from "node:child_process";
import { realpathSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { validId } from "./workspace.mjs";
const [project, checkout] = process.argv.slice(2);
if (!validId(project) || !checkout || !statSync(checkout).isDirectory()) throw new Error("Usage: npm run connect:codex -- PROJECT_ID CHECKOUT_DIRECTORY");
const result = spawnSync("codex", ["mcp", "add", "akasha-" + project, "--", process.execPath, fileURLToPath(new URL("./server.mjs", import.meta.url)), realpathSync(checkout), project], { stdio: "inherit" });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
