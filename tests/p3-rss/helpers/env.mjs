// Shared test setup: target source root (PMWIKI_SRC, default = this repo root) and
// the loader hooks that resolve "@/..." aliases and read .ts files directly.
import { register } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));

export const SRC = process.env.PMWIKI_SRC
  ? resolve(process.env.PMWIKI_SRC)
  : resolve(HERE, "..", "..", "..");

let registered = false;

export function registerAliases() {
  if (registered) return;
  registered = true;
  register("./alias-hooks.mjs", { parentURL: import.meta.url, data: { src: SRC } });
}

export const srcUrl = (rel) => pathToFileURL(join(SRC, rel)).href;
