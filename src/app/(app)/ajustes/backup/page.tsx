"use client"

import * as React from "react"
import Link from "next/link"
import { useLiveQuery } from "dexie-react-hooks"
import { AlertTriangle, ArrowLeft, Download, FileLock2, KeyRound, ShieldCheck, Upload } from "lucide-react"
import { toast } from "sonner"
import { db } from "@/db/database"
import { setSetting } from "@/db/repo"
import { PageHeader, Panel, Pill, Segmented } from "@/components/common/page"
import { Field } from "@/components/common/fields"
import { Sheet } from "@/components/common/sheet"
import { useConfirm } from "@/components/common/confirm"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  applyRestore,
  createBackup,
  MIN_PASSWORD_LENGTH,
  openBackupFile,
  previewRestore,
  TABLE_LABEL,
  type BackupContents,
  type BackupKind,
  type RestoreMode,
  type RestorePreview,
} from "@/backup"
import { downloadBlob, formatBytes } from "@/lib/utils"
import { runStartupTasks } from "@/features/startup"

function fmtDateTime(iso: string | null | undefined) {
  if (!iso) return "—"
  return new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })
}

export default function BackupPage() {
  const lastBackup = useLiveQuery(() => db.settings.get("lastBackupAt"), [])?.value as string | undefined

  return (
    <>
      <Link href="/ajustes/" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Ajustes
      </Link>
      <PageHeader
        title="Backup e restauração"
        description="Seus dados existem só neste aparelho. O backup é a forma de protegê-los e de levá-los para outro dispositivo."
      />
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <ShieldCheck className="size-4 text-primary" /> Último backup: <strong className="text-foreground">{fmtDateTime(lastBackup)}</strong>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <ExportPanel />
        <ImportPanel />
      </div>
      <Panel title="Como funciona">
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
          <li>O arquivo <code>.meubolso</code> é um ZIP com seus dados (JSON) e os arquivos do cofre, criptografado com AES-256 a partir da sua senha.</li>
          <li>Sem a senha não há como abrir o backup — nem nós conseguimos recuperar. Guarde-a num gerenciador de senhas.</li>
          <li>Cada arquivo do cofre é conferido (SHA-256) na restauração; qualquer alteração ou corrupção é detectada.</li>
          <li>Para levar para o celular: exporte aqui, envie o arquivo para você mesmo (ex.: nuvem pessoal, cabo, AirDrop) e restaure lá.</li>
          <li>O backup também aceita o arquivo JSON da versão antiga do Meu Bolso.</li>
        </ul>
      </Panel>
    </>
  )
}

function ExportPanel() {
  const [kind, setKind] = React.useState<BackupKind>("completo")
  const [pw, setPw] = React.useState("")
  const [pw2, setPw2] = React.useState("")
  const [busy, setBusy] = React.useState<string | null>(null)
  const sizes = useLiveQuery(async () => {
    const docs = await db.documents.toArray()
    return { files: docs.reduce((a, d) => a + d.fileCount, 0), bytes: docs.reduce((a, d) => a + d.totalSize, 0) }
  }, [])

  const run = async () => {
    if (pw.length < MIN_PASSWORD_LENGTH) return toast.error(`Use uma senha com pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`)
    if (pw !== pw2) return toast.error("As senhas não conferem.")
    setBusy("Preparando…")
    try {
      const isMobile = /Android|iPhone|iPad/i.test(navigator.userAgent)
      const { blob, filename } = await createBackup(db, {
        kind,
        password: pw,
        deviceLabel: isMobile ? "celular" : "computador",
        onProgress: (p) => setBusy(p.stage === "criptografando" ? `Criptografando… ${Math.round(p.progress * 100)}%` : `Lendo dados… ${Math.round(p.progress * 100)}%`),
      })
      downloadBlob(blob, filename)
      await setSetting("lastBackupAt", new Date().toISOString())
      toast.success(`Backup gerado (${formatBytes(blob.size)}). Guarde o arquivo em local seguro.`)
      setPw("")
      setPw2("")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível gerar o backup.")
    } finally {
      setBusy(null)
    }
  }

  return (
    <Panel
      title={
        <span className="flex items-center gap-2">
          <Download className="size-4 text-primary" /> Exportar backup
        </span>
      }
    >
      <div className="space-y-4">
        <Segmented
          value={kind}
          onChange={setKind}
          options={[
            { value: "completo", label: "Completo" },
            { value: "dados", label: "Só dados" },
          ]}
        />
        <p className="text-xs text-muted-foreground">
          {kind === "completo"
            ? `Inclui os ${sizes?.files ?? 0} arquivos do cofre (${formatBytes(sizes?.bytes ?? 0)}).`
            : "Só os dados estruturados — arquivo pequeno para backups frequentes. Não inclui documentos."}
        </p>
        <Field label="Senha do backup" hint={`Mínimo de ${MIN_PASSWORD_LENGTH} caracteres. Não há como recuperar.`}>
          <Input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
        </Field>
        <Field label="Repita a senha">
          <Input type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
        </Field>
        <Button size="lg" className="w-full" onClick={run} disabled={!!busy}>
          <FileLock2 /> {busy ?? "Gerar backup criptografado"}
        </Button>
      </div>
    </Panel>
  )
}

function ImportPanel() {
  const confirm = useConfirm()
  const inputRef = React.useRef<HTMLInputElement>(null)
  const [file, setFile] = React.useState<File | null>(null)
  const [needsPw, setNeedsPw] = React.useState(false)
  const [pw, setPw] = React.useState("")
  const [busy, setBusy] = React.useState<string | null>(null)
  const [contents, setContents] = React.useState<BackupContents | null>(null)
  const [legacy, setLegacy] = React.useState(false)
  const [preview, setPreview] = React.useState<RestorePreview | null>(null)
  const [mode, setMode] = React.useState<RestoreMode>("mesclar")

  const reset = () => {
    setFile(null)
    setNeedsPw(false)
    setPw("")
    setContents(null)
    setPreview(null)
    setMode("mesclar")
    if (inputRef.current) inputRef.current.value = ""
  }

  const open = async (f: File, password?: string) => {
    setBusy("Abrindo…")
    try {
      const res = await openBackupFile(db, f, password, (p) => setBusy(`Descriptografando… ${Math.round(p * 100)}%`))
      if (res.kind === "needs-password") {
        setNeedsPw(true)
        return
      }
      setNeedsPw(false)
      setContents(res.contents)
      setLegacy(res.legacy)
      setPreview(await previewRestore(db, res.contents))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível abrir o backup.")
    } finally {
      setBusy(null)
    }
  }

  const apply = async () => {
    if (!contents || !preview) return
    const ok =
      mode === "substituir"
        ? await confirm({
            title: "Substituir todos os dados?",
            description:
              "Todos os dados deste aparelho serão apagados e trocados pelos do backup. Recomendado: exporte um backup do estado atual antes.",
            confirmLabel: "Substituir",
            destructive: true,
            typeToConfirm: "SUBSTITUIR",
          })
        : await confirm({
            title: "Mesclar backup?",
            description: "Registros novos serão adicionados e os existentes atualizados só quando a versão do backup for mais recente.",
            confirmLabel: "Mesclar",
          })
    if (!ok) return
    setBusy("Restaurando…")
    try {
      const r = await applyRestore(db, contents, mode)
      await runStartupTasks()
      toast.success(`Restauração concluída: ${r.written} registros gravados${r.skipped ? `, ${r.skipped} mantidos` : ""}.`)
      reset()
    } catch (err) {
      toast.error(
        err instanceof Error && /quota|espaço/i.test(err.message)
          ? "Sem espaço no aparelho para restaurar. Nada foi alterado."
          : "A restauração falhou e nada foi alterado.",
      )
    } finally {
      setBusy(null)
    }
  }

  return (
    <Panel
      title={
        <span className="flex items-center gap-2">
          <Upload className="size-4 text-primary" /> Restaurar backup
        </span>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">Você verá uma prévia antes de qualquer alteração.</p>
        <input
          ref={inputRef}
          type="file"
          accept=".meubolso,.json,application/octet-stream,application/json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (!f) return
            setFile(f)
            setContents(null)
            setPreview(null)
            open(f)
          }}
        />
        <Button size="lg" variant="outline" className="w-full" onClick={() => inputRef.current?.click()} disabled={!!busy}>
          <Upload /> {busy ?? (file ? file.name : "Escolher arquivo de backup")}
        </Button>
        {needsPw && file && (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault()
              open(file, pw)
            }}
          >
            <Field label="Senha do backup">
              <Input type="password" autoFocus value={pw} onChange={(e) => setPw(e.target.value)} />
            </Field>
            <Button type="submit" className="w-full" disabled={!pw || !!busy}>
              <KeyRound /> Abrir
            </Button>
          </form>
        )}
      </div>

      <Sheet
        open={!!preview}
        onOpenChange={(o) => !o && reset()}
        title="Prévia da restauração"
        description={
          contents
            ? legacy
              ? "Backup da versão antiga do Meu Bolso (somente dados financeiros)."
              : `Backup ${contents.manifest.kind} de ${fmtDateTime(contents.manifest.createdAt)}${contents.manifest.deviceLabel ? ` · ${contents.manifest.deviceLabel}` : ""}`
            : undefined
        }
        size="lg"
        footer={
          <>
            <Button variant="outline" size="lg" onClick={reset}>
              Cancelar
            </Button>
            <Button size="lg" variant={mode === "substituir" ? "destructive" : "default"} onClick={apply} disabled={!!busy}>
              {busy ?? (mode === "substituir" ? "Substituir dados" : "Mesclar dados")}
            </Button>
          </>
        }
      >
        {preview && contents && (
          <div className="space-y-4 pt-1">
            {preview.backupIsOlder && (
              <div className="flex gap-2 rounded-xl bg-warning-soft p-3 text-sm">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
                <span>
                  Este backup é mais antigo que as últimas alterações deste aparelho ({fmtDateTime(preview.localNewestChange)}). Ao mesclar, os dados mais
                  recentes daqui são mantidos.
                </span>
              </div>
            )}
            {preview.sameInstance && (
              <div className="flex gap-2 rounded-xl bg-info-soft p-3 text-sm">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-info" />
                <span>Este backup foi feito neste mesmo aparelho.</span>
              </div>
            )}
            <Segmented
              className="w-full"
              value={mode}
              onChange={setMode}
              options={[
                { value: "mesclar", label: "Mesclar (seguro)" },
                { value: "substituir", label: "Substituir tudo" },
              ]}
            />
            <div className="overflow-hidden rounded-xl border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium">Tipo</th>
                    <th className="px-2 py-2 text-right font-medium">No backup</th>
                    <th className="px-2 py-2 text-right font-medium">Novos</th>
                    <th className="px-3 py-2 text-right font-medium">Neste aparelho</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {preview.tables
                    .filter((t) => t.total > 0 || (preview.localCounts[t.table] ?? 0) > 0)
                    .map((t) => (
                      <tr key={t.table}>
                        <td className="px-3 py-2">
                          {TABLE_LABEL[t.table]}
                          {t.maisRecentesNoBackup > 0 && (
                            <Pill tone="info" className="ml-1.5">
                              {t.maisRecentesNoBackup} atualizados
                            </Pill>
                          )}
                        </td>
                        <td className="px-2 py-2 text-right tabular">{t.total}</td>
                        <td className="px-2 py-2 text-right tabular">{t.novos}</td>
                        <td className="px-3 py-2 text-right tabular text-muted-foreground">{preview.localCounts[t.table] ?? 0}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-muted-foreground">
              Arquivos do cofre no backup: {formatBytes(preview.fileBytesTotal)}. A restauração é atômica: se algo falhar, nada é alterado.
              {contents.manifest.kind === "dados" && " Backup só de dados: os arquivos já guardados neste aparelho são preservados."}
            </p>
          </div>
        )}
      </Sheet>
    </Panel>
  )
}
