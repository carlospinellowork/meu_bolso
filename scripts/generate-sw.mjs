// Gera out/sw.js depois do `next build` com a lista versionada de arquivos do site.
// Estratégia: pré-cache completo (o app inteiro funciona offline), cache-first,
// e atualização controlada pelo usuário ("Nova versão disponível").
import { createHash } from "node:crypto"
import { readdir, readFile, stat, writeFile } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const outDir = path.join(root, "out")
const BASE = process.env.SW_BASE_PATH ?? "/meu_bolso"

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  const files = []
  for (const e of entries) {
    const full = path.join(dir, e.name)
    if (e.isDirectory()) files.push(...(await walk(full)))
    else files.push(full)
  }
  return files
}

const all = await walk(outDir)
const hash = createHash("sha256")
// A própria lógica do SW entra na versão: mudar este script também gera atualização.
hash.update(await readFile(fileURLToPath(import.meta.url)))
const urls = []
for (const file of all.sort()) {
  const rel = path.relative(outDir, file).split(path.sep).join("/")
  if (rel === "sw.js" || rel === ".nojekyll" || rel.endsWith(".map")) continue
  const s = await stat(file)
  if (s.size > 5 * 1024 * 1024) continue
  hash.update(rel)
  hash.update(await readFile(file))
  // index.html é servido pela URL da pasta (trailingSlash).
  const url = rel.endsWith("index.html") ? `${BASE}/${rel.slice(0, -"index.html".length)}` : `${BASE}/${rel}`
  urls.push(url)
}
const version = hash.digest("hex").slice(0, 12)

const sw = `/* Meu Bolso — service worker gerado em build. Versão ${version} */
const VERSION = ${JSON.stringify(version)};
const CACHE = "meubolso-" + VERSION;
const BASE = ${JSON.stringify(BASE)};
const PRECACHE = ${JSON.stringify(urls)};

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then(async (cache) => {
      // Baixa em lotes para não falhar tudo por um arquivo.
      const batch = 20;
      for (let i = 0; i < PRECACHE.length; i += batch) {
        await Promise.all(
          PRECACHE.slice(i, i + batch).map((u) =>
            cache.add(new Request(u, { cache: "reload" })).catch(() => undefined)
          )
        );
      }
    })
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith("meubolso-") && k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

function normalize(url) {
  let p = url.pathname;
  if (p.endsWith("/index.html")) p = p.slice(0, -"index.html".length);
  // Rotas sem barra final viram pasta (trailingSlash: true)
  if (!p.endsWith("/") && !/\\.[a-z0-9]+$/i.test(p)) p += "/";
  return p;
}

const PRECACHE_SET = new Set(PRECACHE);

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(BASE)) return;
  const path = normalize(url);

  // Consulta exata (rápida) pela URL sem query string; nada de ignoreSearch,
  // que no Chrome percorre o cache inteiro a cada requisição.
  if (PRECACHE_SET.has(path)) {
    event.respondWith(
      caches.match(path, { cacheName: CACHE }).then((hit) => hit || fetch(req))
    );
    return;
  }
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).catch(() => caches.match(BASE + "/", { cacheName: CACHE }).then((r) => r || Response.error()))
    );
  }
});
`

await writeFile(path.join(outDir, "sw.js"), sw)
await writeFile(path.join(outDir, ".nojekyll"), "")
console.log(`sw.js gerado: ${urls.length} arquivos, versão ${version}`)
