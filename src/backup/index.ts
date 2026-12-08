// API de backup usada pela tela de Ajustes.
import type { MeuBolsoDB } from "@/db/database"
import { buildArchive, readArchive, type BackupContents, type BackupKind } from "./archive"
import { decryptBytes, encryptBytes, isEncryptedBackup } from "./crypto"
import { convertLegacy, isLegacyBackup } from "./legacy-v1"

export { previewRestore, applyRestore, TABLE_LABEL } from "./restore"
export type { RestoreMode, RestorePreview, TablePreview } from "./restore"
export type { BackupContents, BackupKind } from "./archive"

export const APP_VERSION = "2.0.0"
export const BACKUP_EXTENSION = ".meubolso"
export const MIN_PASSWORD_LENGTH = 8

export interface ExportProgress {
  stage: "lendo" | "compactando" | "criptografando"
  progress: number
}

export async function createBackup(
  db: MeuBolsoDB,
  opts: { kind: BackupKind; password: string; deviceLabel?: string; onProgress?: (p: ExportProgress) => void },
): Promise<{ blob: Blob; filename: string }> {
  if (opts.password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`A senha precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`)
  }
  opts.onProgress?.({ stage: "lendo", progress: 0 })
  const zip = await buildArchive(db, {
    kind: opts.kind,
    appVersion: APP_VERSION,
    deviceLabel: opts.deviceLabel,
    onProgress: (p) => opts.onProgress?.({ stage: "lendo", progress: p }),
  })
  opts.onProgress?.({ stage: "criptografando", progress: 0 })
  const blob = await encryptBytes(zip, opts.password, {
    onProgress: (p) => opts.onProgress?.({ stage: "criptografando", progress: p }),
  })
  const stamp = new Date()
  const pad = (n: number) => String(n).padStart(2, "0")
  const date = `${stamp.getFullYear()}-${pad(stamp.getMonth() + 1)}-${pad(stamp.getDate())}_${pad(stamp.getHours())}${pad(stamp.getMinutes())}`
  const suffix = opts.kind === "dados" ? "dados" : "completo"
  return { blob, filename: `meu-bolso_${suffix}_${date}${BACKUP_EXTENSION}` }
}

export type OpenResult =
  | { kind: "needs-password" }
  | { kind: "ok"; contents: BackupContents; legacy: boolean }

/** Abre um arquivo de backup. Sem senha, só identifica se é criptografado. */
export async function openBackupFile(
  db: MeuBolsoDB,
  file: Blob,
  password?: string,
  onProgress?: (p: number) => void,
): Promise<OpenResult> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  if (isEncryptedBackup(bytes)) {
    if (!password) return { kind: "needs-password" }
    const zip = await decryptBytes(bytes, password, onProgress)
    return { kind: "ok", contents: await readArchive(zip, db.verno), legacy: false }
  }
  // Backup JSON do app antigo.
  let json: unknown
  try {
    json = JSON.parse(new TextDecoder().decode(bytes))
  } catch {
    throw new Error("Arquivo não reconhecido. Escolha um backup .meubolso ou o JSON do app antigo.")
  }
  if (!isLegacyBackup(json)) throw new Error("Arquivo JSON não reconhecido como backup do Meu Bolso.")
  return { kind: "ok", contents: convertLegacy(json), legacy: true }
}
