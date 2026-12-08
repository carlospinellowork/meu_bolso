// Gera os ícones PNG do PWA a partir de scripts/icon.svg (rodar: node scripts/generate-icons.mjs).
import sharp from "sharp"
import { readFile, mkdir } from "node:fs/promises"
import { fileURLToPath } from "node:url"
import path from "node:path"

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const svg = await readFile(path.join(root, "scripts/icon.svg"))
const out = path.join(root, "public/icons")
await mkdir(out, { recursive: true })

await sharp(svg).resize(192, 192).png().toFile(path.join(out, "icon-192.png"))
await sharp(svg).resize(512, 512).png().toFile(path.join(out, "icon-512.png"))
await sharp(svg).resize(180, 180).flatten({ background: "#14162E" }).png().toFile(path.join(out, "apple-touch-icon.png"))
// Maskable: fundo cheio, desenho reduzido para a "zona segura" (80%).
const inner = await sharp(svg).resize(400, 400).png().toBuffer()
await sharp({ create: { width: 512, height: 512, channels: 4, background: "#14162E" } })
  .composite([{ input: inner, gravity: "center" }])
  .png()
  .toFile(path.join(out, "maskable-512.png"))
await sharp(svg).resize(48, 48).png().toFile(path.join(out, "favicon-48.png"))
console.log("Ícones gerados em public/icons")
