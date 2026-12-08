"use client"

import * as React from "react"
import { toast } from "sonner"
import { Field, FormGrid, MoneyInput, NativeSelect, Textarea } from "@/components/common/fields"
import { Sheet } from "@/components/common/sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { Company, CompanyStatus, TaxRegime } from "@/db/types"
import { formatCNPJ, onlyDigits } from "@/lib/utils"
import type { Cents } from "@/lib/money"
import { normalizeCnaeList, validateCompanyForm } from "../logic"
import { createCompany, updateCompany, type CompanyInput } from "../repo"

export const REGIME_LABEL: Record<TaxRegime, string> = {
  mei: "MEI",
  simples: "Simples Nacional",
  presumido: "Lucro presumido",
  real: "Lucro real",
}
export const SITUACAO_LABEL: Record<CompanyStatus, string> = {
  ativa: "Ativa",
  suspensa: "Suspensa",
  inapta: "Inapta",
  baixada: "Baixada",
  nula: "Nula",
}

export function CompanyForm({
  open,
  company,
  onClose,
}: {
  open: boolean
  company?: Company
  onClose: () => void
}) {
  if (!open) return null
  return <CompanyFormInner key={company?.id ?? "novo"} company={company} onClose={onClose} />
}

function CompanyFormInner({ company, onClose }: { company?: Company; onClose: () => void }) {
  const [cnpj, setCnpj] = React.useState(formatCNPJ(company?.cnpj ?? ""))
  const [razao, setRazao] = React.useState(company?.razaoSocial ?? "")
  const [fantasia, setFantasia] = React.useState(company?.nomeFantasia ?? "")
  const [cnae, setCnae] = React.useState(company?.cnaePrincipal ?? "")
  const [cnaes2, setCnaes2] = React.useState((company?.cnaesSecundarios ?? []).join("\n"))
  const [regime, setRegime] = React.useState<TaxRegime>(company?.regime ?? "mei")
  const [situacao, setSituacao] = React.useState<CompanyStatus>(company?.situacao ?? "ativa")
  const [abertura, setAbertura] = React.useState(company?.abertura ?? "")
  const [municipio, setMunicipio] = React.useState(company?.municipio ?? "")
  const [uf, setUf] = React.useState(company?.uf ?? "")
  const [im, setIm] = React.useState(company?.inscricaoMunicipal ?? "")
  const [das, setDas] = React.useState<Cents | null>(company?.dasMonthlyCents ?? null)
  const [notes, setNotes] = React.useState(company?.notes ?? "")
  const [errors, setErrors] = React.useState<Record<string, string>>({})
  const [busy, setBusy] = React.useState(false)

  async function save() {
    const errs = validateCompanyForm({ cnpj, razaoSocial: razao, uf })
    setErrors(errs)
    if (Object.keys(errs).length) return
    const input: CompanyInput = {
      cnpj: onlyDigits(cnpj),
      razaoSocial: razao.trim(),
      nomeFantasia: fantasia.trim() || undefined,
      cnaePrincipal: cnae.trim() || undefined,
      cnaesSecundarios: normalizeCnaeList(cnaes2),
      regime,
      situacao,
      abertura: abertura || undefined,
      municipio: municipio.trim() || undefined,
      uf: uf.trim().toUpperCase() || undefined,
      inscricaoMunicipal: im.trim() || undefined,
      dasMonthlyCents: das ?? undefined,
      notes: notes.trim() || undefined,
    }
    setBusy(true)
    try {
      if (company) await updateCompany(company, input)
      else await createCompany(input)
      toast.success(company ? "Empresa atualizada." : "Empresa cadastrada.")
      onClose()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open
      onOpenChange={(v) => !v && onClose()}
      title={company ? "Editar empresa" : "Cadastrar empresa"}
      size="lg"
      footer={
        <>
          <Button variant="outline" size="lg" onClick={onClose}>
            Cancelar
          </Button>
          <Button size="lg" disabled={busy} onClick={save}>
            Salvar
          </Button>
        </>
      }
    >
      <div className="space-y-4 pt-2">
        <FormGrid>
          <Field label="CNPJ" error={errors.cnpj}>
            <Input
              inputMode="numeric"
              value={cnpj}
              onChange={(e) => setCnpj(formatCNPJ(e.target.value))}
              placeholder="00.000.000/0000-00"
              aria-invalid={!!errors.cnpj || undefined}
            />
          </Field>
          <Field label="Regime">
            <NativeSelect value={regime} onChange={(e) => setRegime(e.target.value as TaxRegime)}>
              {Object.entries(REGIME_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </NativeSelect>
          </Field>
        </FormGrid>
        <Field label="Razão social" error={errors.razaoSocial}>
          <Input value={razao} onChange={(e) => setRazao(e.target.value)} aria-invalid={!!errors.razaoSocial || undefined} />
        </Field>
        <Field label="Nome fantasia (opcional)">
          <Input value={fantasia} onChange={(e) => setFantasia(e.target.value)} />
        </Field>
        <FormGrid>
          <Field label="Situação cadastral">
            <NativeSelect value={situacao} onChange={(e) => setSituacao(e.target.value as CompanyStatus)}>
              {Object.entries(SITUACAO_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Data de abertura">
            <Input type="date" value={abertura} onChange={(e) => setAbertura(e.target.value)} />
          </Field>
        </FormGrid>
        <Field label="CNAE principal">
          <Input value={cnae} onChange={(e) => setCnae(e.target.value)} placeholder="Ex.: 6201-5/01 — desenvolvimento de software" />
        </Field>
        <Field label="CNAEs secundários" hint="Um por linha ou separados por vírgula.">
          <Textarea value={cnaes2} onChange={(e) => setCnaes2(e.target.value)} />
        </Field>
        <div className="grid grid-cols-[1fr_5rem] gap-4">
          <Field label="Município">
            <Input value={municipio} onChange={(e) => setMunicipio(e.target.value)} />
          </Field>
          <Field label="UF" error={errors.uf}>
            <Input value={uf} maxLength={2} onChange={(e) => setUf(e.target.value.toUpperCase())} />
          </Field>
        </div>
        <FormGrid>
          <Field label="Inscrição municipal">
            <Input value={im} onChange={(e) => setIm(e.target.value)} />
          </Field>
          <Field label="Valor mensal do DAS" hint="Usado para sugerir o valor na agenda.">
            <MoneyInput value={das} onChange={setDas} />
          </Field>
        </FormGrid>
        <Field label="Notas (opcional)">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
      </div>
    </Sheet>
  )
}
