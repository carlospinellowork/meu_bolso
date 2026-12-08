"use client"

import * as React from "react"
import { DOC_CATEGORY_LABEL, DOC_TYPE_BY_ID, DOC_TYPES } from "@/db/catalog"
import type { DocCategory } from "@/db/types"
import { Field, FormGrid, NativeSelect, Textarea } from "@/components/common/fields"
import { Input } from "@/components/ui/input"
import { useEntities, useEntityName } from "@/features/shared/hooks"
import { suggestTitle, type DocFormState } from "../logic"

const GROUPS = (Object.keys(DOC_CATEGORY_LABEL) as DocCategory[])
  .map((c) => ({ category: c, types: DOC_TYPES.filter((t) => t.category === c) }))
  .filter((g) => g.types.length > 0)

/** Campos de metadados de um documento (usado no cadastro e na edição). */
export function DocumentFormFields({
  value,
  onChange,
}: {
  value: DocFormState
  onChange: (v: DocFormState) => void
}) {
  const entities = useEntities()
  const entityName = useEntityName()
  const info = DOC_TYPE_BY_ID[value.docType]

  const set = (patch: Partial<DocFormState>) => {
    const next = { ...value, ...patch }
    if (!next.titleTouched && !("title" in patch)) {
      next.title = suggestTitle(next.docType, next.periodRef || null, Number(next.yearRef) || null)
    }
    onChange(next)
  }

  return (
    <div className="space-y-4">
      <Field label="Tipo de documento" htmlFor="doc-type">
        <NativeSelect id="doc-type" value={value.docType} onChange={(e) => set({ docType: e.target.value })}>
          {GROUPS.map((g) => (
            <optgroup key={g.category} label={DOC_CATEGORY_LABEL[g.category]}>
              {g.types.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </optgroup>
          ))}
        </NativeSelect>
      </Field>
      <Field label="Título" htmlFor="doc-title">
        <Input
          id="doc-title"
          value={value.title}
          maxLength={120}
          onChange={(e) => set({ title: e.target.value, titleTouched: true })}
        />
      </Field>
      <Field label="Titular" htmlFor="doc-entity">
        <NativeSelect id="doc-entity" value={value.entityId} onChange={(e) => set({ entityId: e.target.value })}>
          {entities.map((e) => (
            <option key={e.id} value={e.id}>
              {e.type === "pf" ? "Pessoa física" : "Empresa"} — {entityName(e.id) || e.name}
            </option>
          ))}
        </NativeSelect>
      </Field>
      {info?.period === "mensal" && (
        <Field label="Mês de referência" htmlFor="doc-month" hint="Usado na comprovação de renda.">
          <Input id="doc-month" type="month" value={value.periodRef} onChange={(e) => set({ periodRef: e.target.value })} />
        </Field>
      )}
      {info?.period === "anual" && (
        <Field label="Ano de referência" htmlFor="doc-year" hint="Ano-calendário do documento.">
          <Input
            id="doc-year"
            inputMode="numeric"
            maxLength={4}
            placeholder="2025"
            value={value.yearRef}
            onChange={(e) => set({ yearRef: e.target.value.replace(/\D/g, "").slice(0, 4) })}
          />
        </Field>
      )}
      <FormGrid>
        <Field label="Data de emissão" htmlFor="doc-issue">
          <Input id="doc-issue" type="date" value={value.issueDate} onChange={(e) => set({ issueDate: e.target.value })} />
        </Field>
        {info?.hasExpiry && (
          <Field label="Validade" htmlFor="doc-expiry">
            <Input id="doc-expiry" type="date" value={value.expiryDate} onChange={(e) => set({ expiryDate: e.target.value })} />
          </Field>
        )}
      </FormGrid>
      <Field label="Tags" htmlFor="doc-tags" hint="Separe por vírgula.">
        <Input id="doc-tags" value={value.tags} onChange={(e) => set({ tags: e.target.value })} />
      </Field>
      <Field label="Notas" htmlFor="doc-notes">
        <Textarea id="doc-notes" value={value.notes} onChange={(e) => set({ notes: e.target.value })} />
      </Field>
    </div>
  )
}
