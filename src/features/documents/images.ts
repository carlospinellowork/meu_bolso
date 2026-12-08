// Compressão de fotos no navegador. Tudo local: nada é enviado para a rede.

export const MAX_SIDE = 2560
export const JPEG_QUALITY = 0.88
export const THUMB_SIDE = 360
export const THUMB_QUALITY = 0.75

export interface ProcessedFile {
  name: string
  mime: string
  size: number
  originalSize: number
  blob: Blob
  thumb: Blob | null
  width: number | null
  height: number | null
  /** true se a versão comprimida foi usada no lugar do original. */
  compressed: boolean
}

/** Reduz (sem ampliar) mantendo a proporção, com o lado maior limitado a `max`. */
export function fitWithin(width: number, height: number, max: number): { width: number; height: number } {
  const longest = Math.max(width, height)
  if (longest <= max) return { width, height }
  const k = max / longest
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)) }
}

/** Troca a extensão do nome (ex.: foto.png -> foto.jpg). */
export function withExtension(name: string, ext: string): string {
  const i = name.lastIndexOf(".")
  const base = i > 0 ? name.slice(0, i) : name
  return `${base}.${ext}`
}

export function isImage(mime: string): boolean {
  return mime.startsWith("image/")
}

export function isPdf(mime: string): boolean {
  return mime === "application/pdf"
}

async function renderJpeg(bitmap: ImageBitmap, width: number, height: number, quality: number): Promise<Blob | null> {
  const draw = (ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D) => {
    ctx.fillStyle = "#ffffff" // PNG com transparência vira fundo branco no JPEG
    ctx.fillRect(0, 0, width, height)
    ctx.imageSmoothingQuality = "high"
    ctx.drawImage(bitmap, 0, 0, width, height)
  }
  if (typeof OffscreenCanvas !== "undefined") {
    const canvas = new OffscreenCanvas(width, height)
    const ctx = canvas.getContext("2d")
    if (!ctx) return null
    draw(ctx)
    return canvas.convertToBlob({ type: "image/jpeg", quality })
  }
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext("2d")
  if (!ctx) return null
  draw(ctx)
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/jpeg", quality))
}

/**
 * Comprime imagens (lado maior até 2560 px, JPEG 0,88) mantendo o original se
 * o resultado não for menor, e gera miniatura. PDFs e outros arquivos não mudam.
 */
export async function processFile(file: File): Promise<ProcessedFile> {
  const original: ProcessedFile = {
    name: file.name || "arquivo",
    mime: file.type || "application/octet-stream",
    size: file.size,
    originalSize: file.size,
    blob: file,
    thumb: null,
    width: null,
    height: null,
    compressed: false,
  }
  if (!isImage(file.type) || typeof createImageBitmap === "undefined") return original

  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" })
  } catch {
    return original // formato que o navegador não decodifica (ex.: HEIC fora do Safari)
  }

  try {
    const result = { ...original, width: bitmap.width, height: bitmap.height }
    try {
      const target = fitWithin(bitmap.width, bitmap.height, MAX_SIDE)
      const jpeg = await renderJpeg(bitmap, target.width, target.height, JPEG_QUALITY)
      if (jpeg && jpeg.size < file.size) {
        result.blob = jpeg
        result.size = jpeg.size
        result.mime = "image/jpeg"
        result.name = withExtension(original.name, "jpg")
        result.width = target.width
        result.height = target.height
        result.compressed = true
      }
      const t = fitWithin(bitmap.width, bitmap.height, THUMB_SIDE)
      result.thumb = await renderJpeg(bitmap, t.width, t.height, THUMB_QUALITY)
    } catch {
      // Mantém o original sem miniatura se o canvas falhar.
    }
    return result
  } finally {
    bitmap.close()
  }
}
