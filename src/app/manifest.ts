import type { MetadataRoute } from "next"
import { BASE_PATH } from "@/lib/utils"

export const dynamic = "force-static"

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: `${BASE_PATH}/`,
    name: "Meu Bolso",
    short_name: "Meu Bolso",
    description: "Finanças, documentos e obrigações — tudo guardado só no seu dispositivo.",
    lang: "pt-BR",
    start_url: `${BASE_PATH}/`,
    scope: `${BASE_PATH}/`,
    display: "standalone",
    orientation: "portrait",
    background_color: "#f6f7f5",
    theme_color: "#f6f7f5",
    categories: ["finance", "productivity"],
    icons: [
      { src: `${BASE_PATH}/icons/icon-192.png`, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: `${BASE_PATH}/icons/icon-512.png`, sizes: "512x512", type: "image/png", purpose: "any" },
      { src: `${BASE_PATH}/icons/maskable-512.png`, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Novo lançamento", url: `${BASE_PATH}/movimentacoes/?novo=1` },
      { name: "Guardar documento", url: `${BASE_PATH}/cofre/?novo=1` },
      { name: "Agenda", url: `${BASE_PATH}/agenda/` },
    ],
  }
}
