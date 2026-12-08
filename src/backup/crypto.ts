// Criptografia do backup: PBKDF2-SHA256 (senha → chave) + AES-256-GCM em blocos.
//
// Arquivo .meubolso:
//   "MBK1" | uint32 tamanho do cabeçalho | cabeçalho JSON | blocos...
//   bloco = uint32 tamanho | ciphertext (com tag GCM de 16 bytes)
// IV de cada bloco = prefixo aleatório (8 bytes) + índice do bloco (4 bytes).
// AAD = cabeçalho + índice + flag de último bloco → detecta adulteração,
// reordenação e truncamento. Senha errada falha já no primeiro bloco.

const MAGIC = new TextEncoder().encode("MBK1")
export const DEFAULT_ITERATIONS = 600_000
export const CHUNK_SIZE = 4 * 1024 * 1024

export interface CryptoHeader {
  v: 1
  kdf: "PBKDF2-SHA256"
  iterations: number
  salt: string // base64
  noncePrefix: string // base64 (8 bytes)
  cipher: "AES-256-GCM"
  chunkSize: number
}

export class BackupCryptoError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "BackupCryptoError"
  }
}

const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes))
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

async function deriveKey(password: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"])
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  )
}

function chunkIv(prefix: Uint8Array, index: number): Uint8Array {
  const iv = new Uint8Array(12)
  iv.set(prefix, 0)
  new DataView(iv.buffer).setUint32(8, index, false)
  return iv
}

function chunkAad(headerBytes: Uint8Array, index: number, last: boolean): Uint8Array {
  const aad = new Uint8Array(headerBytes.length + 5)
  aad.set(headerBytes, 0)
  const dv = new DataView(aad.buffer)
  dv.setUint32(headerBytes.length, index, false)
  aad[headerBytes.length + 4] = last ? 1 : 0
  return aad
}

function u32(n: number): Uint8Array {
  const b = new Uint8Array(4)
  new DataView(b.buffer).setUint32(0, n, true)
  return b
}

export async function encryptBytes(
  plain: Uint8Array,
  password: string,
  opts: { iterations?: number; chunkSize?: number; onProgress?: (p: number) => void } = {},
): Promise<Blob> {
  const iterations = opts.iterations ?? DEFAULT_ITERATIONS
  const chunkSize = opts.chunkSize ?? CHUNK_SIZE
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const prefix = crypto.getRandomValues(new Uint8Array(8))
  const header: CryptoHeader = {
    v: 1,
    kdf: "PBKDF2-SHA256",
    iterations,
    salt: b64(salt),
    noncePrefix: b64(prefix),
    cipher: "AES-256-GCM",
    chunkSize,
  }
  const headerBytes = new TextEncoder().encode(JSON.stringify(header))
  const key = await deriveKey(password, salt, iterations)

  const parts: BlobPart[] = [MAGIC as BlobPart, u32(headerBytes.length) as BlobPart, headerBytes as BlobPart]
  const total = Math.max(1, Math.ceil(plain.length / chunkSize))
  for (let i = 0; i < total; i++) {
    const slice = plain.subarray(i * chunkSize, Math.min(plain.length, (i + 1) * chunkSize))
    const ct = new Uint8Array(
      await crypto.subtle.encrypt(
        {
          name: "AES-GCM",
          iv: chunkIv(prefix, i) as BufferSource,
          additionalData: chunkAad(headerBytes, i, i === total - 1) as BufferSource,
        },
        key,
        slice as BufferSource,
      ),
    )
    parts.push(u32(ct.length) as BlobPart, ct as BlobPart)
    opts.onProgress?.((i + 1) / total)
  }
  return new Blob(parts, { type: "application/octet-stream" })
}

export function isEncryptedBackup(bytes: Uint8Array): boolean {
  return bytes.length > 8 && MAGIC.every((b, i) => bytes[i] === b)
}

export async function decryptBytes(
  data: Uint8Array,
  password: string,
  onProgress?: (p: number) => void,
): Promise<Uint8Array> {
  if (!isEncryptedBackup(data)) throw new BackupCryptoError("Este arquivo não é um backup do Meu Bolso.")
  const dv = new DataView(data.buffer, data.byteOffset, data.byteLength)
  const headerLen = dv.getUint32(4, true)
  const headerBytes = data.subarray(8, 8 + headerLen)
  let header: CryptoHeader
  try {
    header = JSON.parse(new TextDecoder().decode(headerBytes))
  } catch {
    throw new BackupCryptoError("Cabeçalho do backup corrompido.")
  }
  if (header.v !== 1 || header.cipher !== "AES-256-GCM") {
    throw new BackupCryptoError("Formato de backup não suportado por esta versão do app.")
  }
  const key = await deriveKey(password, unb64(header.salt), header.iterations)
  const prefix = unb64(header.noncePrefix)

  // Primeiro localiza os blocos para saber qual é o último.
  const chunks: [number, number][] = []
  let off = 8 + headerLen
  while (off < data.length) {
    if (off + 4 > data.length) throw new BackupCryptoError("Arquivo de backup incompleto.")
    const len = dv.getUint32(off, true)
    off += 4
    if (off + len > data.length) throw new BackupCryptoError("Arquivo de backup incompleto.")
    chunks.push([off, len])
    off += len
  }
  if (!chunks.length) throw new BackupCryptoError("Arquivo de backup vazio.")

  const out = new Uint8Array(chunks.reduce((acc, [, len]) => acc + len - 16, 0))
  let pos = 0
  for (let i = 0; i < chunks.length; i++) {
    const [start, len] = chunks[i]
    let plain: ArrayBuffer
    try {
      plain = await crypto.subtle.decrypt(
        {
          name: "AES-GCM",
          iv: chunkIv(prefix, i) as BufferSource,
          additionalData: chunkAad(headerBytes, i, i === chunks.length - 1) as BufferSource,
        },
        key,
        data.subarray(start, start + len) as BufferSource,
      )
    } catch {
      throw new BackupCryptoError(
        i === 0 ? "Senha incorreta ou arquivo corrompido." : "O arquivo de backup foi alterado ou está corrompido.",
      )
    }
    out.set(new Uint8Array(plain), pos)
    pos += plain.byteLength
    onProgress?.((i + 1) / chunks.length)
  }
  return out
}
