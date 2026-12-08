"use client"

import * as React from "react"
import Link from "next/link"
import { useLiveQuery } from "dexie-react-hooks"
import { ChevronRight, DatabaseBackup, HardDrive, Monitor, Moon, Palette, Plus, ShieldAlert, Smartphone, Sun, Tags, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { db, DB_NAME } from "@/db/database"
import { createRecord, updateRecord } from "@/db/repo"
import type { Category } from "@/db/types"
import { getStorageStatus, isStandalone, requestPersistence, type StorageStatus } from "@/db/storage"
import { PageHeader, Panel, Pill, ProgressBar, Segmented } from "@/components/common/page"
import { Field, NativeSelect } from "@/components/common/fields"
import { Sheet } from "@/components/common/sheet"
import { useConfirm } from "@/components/common/confirm"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useTheme, type ThemePref } from "@/components/providers/theme-provider"
import { formatBytes } from "@/lib/utils"
import { APP_VERSION } from "@/backup"
import Dexie from "dexie"

export default function AjustesPage() {
  return (
    <>
      <PageHeader title="Ajustes" description="Aparência, dados e armazenamento." />
      <Link href="/ajustes/backup/" className="flex items-center gap-4 rounded-2xl border bg-card p-4 hover:bg-muted/40">
        <span className="flex size-11 items-center justify-center rounded-xl bg-accent text-accent-foreground">
          <DatabaseBackup className="size-5" strokeWidth={1.75} />
        </span>
        <span className="flex-1">
          <span className="block font-medium">Backup e restauração</span>
          <span className="block text-sm text-muted-foreground">Exportar com senha, restaurar e levar para outro aparelho</span>
        </span>
        <ChevronRight className="size-5 text-muted-foreground" />
      </Link>
      <div className="grid gap-4 lg:grid-cols-2">
        <AppearancePanel />
        <StoragePanel />
      </div>
      <CategoriesPanel />
      <RisksPanel />
      <DangerPanel />
      <p className="text-center text-xs text-muted-foreground">Meu Bolso {APP_VERSION} · dados guardados apenas neste aparelho</p>
    </>
  )
}

function AppearancePanel() {
  const { pref, setPref } = useTheme()
  return (
    <Panel title={<span className="flex items-center gap-2"><Palette className="size-4 text-primary" /> Aparência</span>}>
      <Segmented<ThemePref>
        className="w-full"
        value={pref}
        onChange={setPref}
        options={[
          { value: "light", label: "Claro" },
          { value: "dark", label: "Escuro" },
          { value: "system", label: "Sistema" },
        ]}
      />
      <div className="mt-3 flex gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1"><Sun className="size-3.5" /> Claro é o padrão</span>
        <span className="flex items-center gap-1"><Moon className="size-3.5" /> Escuro opcional</span>
      </div>
    </Panel>
  )
}

function StoragePanel() {
  const [status, setStatus] = React.useState<StorageStatus | null>(null)
  const [standalone, setStandalone] = React.useState(false)
  const refresh = React.useCallback(() => {
    getStorageStatus().then(setStatus)
    setStandalone(isStandalone())
  }, [])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- lê estado externo do navegador
  React.useEffect(refresh, [refresh])

  const ask = async () => {
    const ok = await requestPersistence()
    toast[ok ? "success" : "info"](
      ok ? "Armazenamento persistente ativado." : "O navegador não concedeu agora. Instalar o app na tela inicial costuma ajudar.",
    )
    refresh()
  }

  return (
    <Panel title={<span className="flex items-center gap-2"><HardDrive className="size-4 text-primary" /> Armazenamento</span>}>
      {!status ? null : !status.supported ? (
        <p className="text-sm text-muted-foreground">Este navegador não informa o uso de armazenamento.</p>
      ) : (
        <div className="space-y-3 text-sm">
          <div className="flex items-baseline justify-between">
            <span className="text-muted-foreground">Usado</span>
            <span className="tabular">
              {formatBytes(status.usage)} {status.quota ? `de ${formatBytes(status.quota)}` : ""}
            </span>
          </div>
          <ProgressBar value={status.usage} max={Math.max(status.quota, 1)} tone="auto" />
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Proteção contra limpeza automática</span>
            {status.persisted ? <Pill tone="income">Ativa</Pill> : <Pill tone="warning">Não ativa</Pill>}
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              {standalone ? <Smartphone className="size-4" /> : <Monitor className="size-4" />} Instalado como app
            </span>
            {standalone ? <Pill tone="income">Sim</Pill> : <Pill>Não</Pill>}
          </div>
          {!status.persisted && (
            <Button variant="outline" className="w-full" onClick={ask}>
              Pedir armazenamento persistente
            </Button>
          )}
          {!standalone && (
            <p className="text-xs text-muted-foreground">
              Para instalar: no Android (Chrome) toque em ⋮ → “Instalar app”; no iPhone (Safari) toque em Compartilhar → “Adicionar à Tela de Início”.
            </p>
          )}
        </div>
      )}
    </Panel>
  )
}

function CategoriesPanel() {
  const all = useLiveQuery(() => db.categories.toArray(), [], [] as Category[])
  const [editing, setEditing] = React.useState<Category | "new" | null>(null)
  const [name, setName] = React.useState("")
  const [kind, setKind] = React.useState<Category["kind"]>("expense")
  const [color, setColor] = React.useState("#0F6E5E")
  const sorted = [...all].sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name, "pt-BR"))

  const openEdit = (c: Category | null) => {
    setEditing(c ?? "new")
    setName(c?.name ?? "")
    setKind(c?.kind ?? "expense")
    setColor(c?.color ?? "#0F6E5E")
  }
  const save = async () => {
    if (!name.trim()) return
    if (editing === "new") await createRecord<Category>(db.categories, { name: name.trim(), kind, scope: "ambos", color })
    else if (editing) await updateRecord(db.categories, editing.id, { name: name.trim(), color })
    setEditing(null)
    toast.success("Categoria salva.")
  }
  const toggleArchive = async (c: Category) => {
    await updateRecord(db.categories, c.id, { archivedAt: c.archivedAt ? null : new Date().toISOString() })
    setEditing(null)
  }

  return (
    <Panel
      title={<span className="flex items-center gap-2"><Tags className="size-4 text-primary" /> Categorias</span>}
      action={
        <Button size="sm" variant="outline" onClick={() => openEdit(null)}>
          <Plus /> Nova
        </Button>
      }
    >
      <div className="flex flex-wrap gap-2">
        {sorted.map((c) => (
          <button
            key={c.id}
            onClick={() => openEdit(c)}
            className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs ${c.archivedAt ? "opacity-50 line-through" : ""}`}
          >
            <span className="size-2 rounded-full" style={{ background: c.color }} />
            {c.name}
            <span className="text-muted-foreground">{c.kind === "income" ? "↓" : "↑"}</span>
          </button>
        ))}
      </div>
      <Sheet
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        title={editing === "new" ? "Nova categoria" : "Editar categoria"}
        size="sm"
        footer={
          <>
            {editing && editing !== "new" && (
              <Button variant="outline" size="lg" className="sm:mr-auto" onClick={() => toggleArchive(editing)}>
                {editing.archivedAt ? "Reativar" : "Arquivar"}
              </Button>
            )}
            <Button size="lg" onClick={save}>
              Salvar
            </Button>
          </>
        }
      >
        <div className="space-y-4 pt-1">
          <Field label="Nome">
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          {editing === "new" && (
            <Field label="Tipo">
              <NativeSelect value={kind} onChange={(e) => setKind(e.target.value as Category["kind"])}>
                <option value="expense">Despesa</option>
                <option value="income">Receita</option>
              </NativeSelect>
            </Field>
          )}
          <Field label="Cor">
            <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-10 w-16 rounded-lg border bg-card" />
          </Field>
          {editing && editing !== "new" && (
            <p className="text-xs text-muted-foreground">Arquivar esconde a categoria dos formulários, mas mantém o histórico.</p>
          )}
        </div>
      </Sheet>
    </Panel>
  )
}

function RisksPanel() {
  return (
    <Panel title={<span className="flex items-center gap-2"><ShieldAlert className="size-4 text-warning" /> Riscos do armazenamento local</span>}>
      <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
        <li>Os dados ficam no navegador deste aparelho. Limpar os dados do navegador, desinstalar o app ou perder o aparelho apaga tudo — só o backup protege.</li>
        <li>No iPhone, sites não instalados podem ter os dados apagados após alguns dias sem uso. Instale na tela inicial e faça backups regulares.</li>
        <li>Os dados não são criptografados no aparelho: a proteção é o bloqueio de tela do dispositivo.</li>
        <li>O endereço do app no GitHub Pages é compartilhado com outros sites publicados na mesma conta do GitHub; não publique outros sites nesse mesmo endereço sem considerar isso.</li>
        <li>Computador e celular são independentes: alterações em um não aparecem no outro até você restaurar um backup.</li>
      </ul>
    </Panel>
  )
}

function DangerPanel() {
  const confirm = useConfirm()
  const wipe = async () => {
    const ok = await confirm({
      title: "Apagar todos os dados deste aparelho?",
      description: "Lançamentos, documentos, fotos e configurações serão apagados definitivamente. Faça um backup antes.",
      confirmLabel: "Apagar tudo",
      destructive: true,
      typeToConfirm: "APAGAR",
    })
    if (!ok) return
    try {
      db.close()
      await Dexie.delete(DB_NAME)
      if ("caches" in window) for (const k of await caches.keys()) await caches.delete(k)
      localStorage.removeItem("meubolso-theme")
      toast.success("Dados apagados.")
      setTimeout(() => window.location.reload(), 600)
    } catch {
      toast.error("Não foi possível apagar os dados. Feche outras abas do app e tente de novo.")
    }
  }
  return (
    <Panel title={<span className="flex items-center gap-2 text-destructive"><Trash2 className="size-4" /> Excluir dados</span>}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">Remove permanentemente todos os dados do Meu Bolso deste aparelho.</p>
        <Button variant="destructive" onClick={wipe}>
          Apagar tudo
        </Button>
      </div>
    </Panel>
  )
}
