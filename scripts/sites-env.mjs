import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { configureToolEnvironment } from "./tool-environment.mjs";

export const projectRoot = fileURLToPath(new URL("../", import.meta.url));
configureToolEnvironment(projectRoot);
// Keep local Wrangler settings inside the ignored preview directory when the
// user's system configuration directory is unavailable or read-only.
process.env.XDG_CONFIG_HOME = path.join(projectRoot, ".sites-runtime", "xdg");
mkdirSync(process.env.XDG_CONFIG_HOME, { recursive: true });

process.chdir(projectRoot);
for (const directory of [
  path.dirname(process.env.WRANGLER_LOG_PATH),
  process.env.WRANGLER_REGISTRY_PATH,
  process.env.MINIFLARE_REGISTRY_PATH,
]) {
  mkdirSync(directory, { recursive: true });
}
