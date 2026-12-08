// Persistência e cota de armazenamento do navegador.

export class StorageError extends Error {
  constructor(
    message: string,
    public readonly kind: "quota" | "unknown",
    public readonly cause?: unknown,
  ) {
    super(message)
    this.name = "StorageError"
  }
}

function isQuotaError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false
  const e = err as { name?: string; inner?: { name?: string }; message?: string }
  const names = [e.name, e.inner?.name]
  return (
    names.includes("QuotaExceededError") ||
    names.includes("NS_ERROR_DOM_QUOTA_REACHED") ||
    /quota/i.test(e.message ?? "")
  )
}

export function describeStorageError(err: unknown): Error {
  if (err instanceof StorageError) return err
  if (isQuotaError(err)) {
    return new StorageError(
      "Sem espaço de armazenamento no dispositivo. Faça um backup e libere espaço (apague arquivos grandes ou dados de outros apps).",
      "quota",
      err,
    )
  }
  if (err instanceof Error) return err
  return new StorageError("Erro ao gravar os dados no dispositivo.", "unknown", err)
}

export interface StorageStatus {
  supported: boolean
  persisted: boolean
  usage: number
  quota: number
}

export async function getStorageStatus(): Promise<StorageStatus> {
  if (typeof navigator === "undefined" || !navigator.storage) {
    return { supported: false, persisted: false, usage: 0, quota: 0 }
  }
  const [persisted, estimate] = await Promise.all([
    navigator.storage.persisted?.() ?? Promise.resolve(false),
    navigator.storage.estimate?.() ?? Promise.resolve({ usage: 0, quota: 0 } as StorageEstimate),
  ])
  return {
    supported: true,
    persisted,
    usage: estimate.usage ?? 0,
    quota: estimate.quota ?? 0,
  }
}

/** Pede ao navegador para não apagar os dados automaticamente. */
export async function requestPersistence(): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.storage?.persist) return false
  try {
    if (await navigator.storage.persisted()) return true
    return await navigator.storage.persist()
  } catch {
    return false
  }
}

export function isStandalone(): boolean {
  if (typeof window === "undefined") return false
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}
