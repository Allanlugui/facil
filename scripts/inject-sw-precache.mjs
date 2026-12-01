// Pós-build: injeta a lista de assets com hash no sw.js do dist,
// para o PWA funcionar offline desde a primeira visita.
// Uso: `npm run build` (vite build && este script).
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const dist = "dist/client";
const files = readdirSync(join(dist, "assets")).filter((f) => f.endsWith(".js") || f.endsWith(".css"));
const list = ["/", "/index.html", "/manifest.webmanifest", ...files.map((f) => `/assets/${f}`)];
const swPath = join(dist, "sw.js");
let sw = readFileSync(swPath, "utf8");
if (!sw.includes('"__PRECACHE_ASSETS__"')) {
  console.log("sw.js sem placeholder — nada injetado");
  process.exit(1);
}
sw = sw.replace('"__PRECACHE_ASSETS__"', JSON.stringify(list));
writeFileSync(swPath, sw);
console.log(`precache: ${list.length} arquivos (${files.length} chunks + shell)`);
