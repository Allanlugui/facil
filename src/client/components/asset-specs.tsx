/**
 * Ficha técnica do patrimônio (interface): campos técnicos por categoria
 * (gerenciar/desativar/aplicar modelo), seção dinâmica no formulário do ativo,
 * grade de exibição no detalhe e resumo curto na lista.
 */
import { useEffect, useState } from "react";
import { ASSET_SPEC_FIELD_TYPE_LABELS, ASSET_SPEC_TEMPLATES } from "@shared/assets";
import { apiErrorMessage, apiGet, apiPatch, apiPost, fieldErrors } from "../lib/api";
import { formatDate } from "../lib/format";
import { useAsync } from "../lib/hooks";
import {
  Alert,
  Badge,
  Button,
  Card,
  Dialog,
  EmptyState,
  ErrorBlock,
  Field,
  Input,
  LoadingBlock,
  Select,
  Table,
  Textarea,
  useToast,
  type Column,
} from "../lib/ui";

export interface SpecFieldRow {
  id: string;
  categoryId: string;
  key: string;
  label: string;
  type: "text" | "number" | "select" | "date";
  unit: string | null;
  required: boolean;
  options: string[] | null;
  sortOrder: number;
  isActive: boolean;
}

export interface AssetSpecItem {
  fieldId: string;
  key: string;
  label: string;
  type: string;
  unit: string | null;
  value: string | number | null;
}

export type SpecValuesMap = Record<string, string>;

export function formatSpecValue(spec: Pick<AssetSpecItem, "type" | "unit" | "value">): string {
  if (spec.value === null || spec.value === undefined || String(spec.value).trim() === "") return "—";
  if (spec.type === "date") return formatDate(String(spec.value));
  const base = String(spec.value);
  return spec.unit ? `${base} ${spec.unit}` : base;
}

/** Resumo curto das 3 primeiras especificações ativas com valor (lista). */
export function specSummary(specs: AssetSpecItem[] | undefined | null): string {
  if (!specs || specs.length === 0) return "";
  return specs
    .filter((spec) => spec.value !== null && spec.value !== undefined && String(spec.value).trim() !== "")
    .slice(0, 3)
    .map((spec) => `${spec.label}: ${formatSpecValue(spec)}`)
    .join(" • ");
}

/* -------------------------------------------------------------------------- */
/* Seção dinâmica do formulário do ativo                                      */
/* -------------------------------------------------------------------------- */

export function AssetSpecFieldsInput({
  categoryId,
  specValues,
  onChange,
}: {
  categoryId: string;
  specValues: SpecValuesMap;
  onChange: (next: SpecValuesMap) => void;
}) {
  const fields = useAsync(
    () =>
      categoryId
        ? apiGet<{ items: SpecFieldRow[] }>(`/api/assets/categories/${categoryId}/spec-fields`)
        : Promise.resolve({ items: [] as SpecFieldRow[] }),
    [categoryId],
  );

  const setValue = (fieldId: string, value: string) => {
    onChange({ ...specValues, [fieldId]: value });
  };

  return (
    <section className="space-y-3" aria-labelledby="titulo-info-tecnicas">
      <h3 id="titulo-info-tecnicas" className="text-sm font-semibold text-slate-800">
        Informações técnicas
      </h3>
      {!categoryId ? (
        <p className="text-sm text-slate-500">
          Selecione a categoria para carregar os campos técnicos do equipamento.
        </p>
      ) : fields.loading && !fields.data ? (
        <LoadingBlock label="Carregando campos técnicos..." />
      ) : fields.error ? (
        <ErrorBlock message={fields.error} onRetry={fields.reload} />
      ) : (fields.data?.items.length ?? 0) === 0 ? (
        <p className="text-sm text-slate-500">
          Esta categoria não tem campos técnicos definidos. Configure em Categorias &gt; Campos
          técnicos.
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {(fields.data?.items ?? []).map((field) => {
            const inputId = `assetSpec-${field.key}`;
            const label = field.unit ? `${field.label} (${field.unit})` : field.label;
            const current = specValues[field.id] ?? "";
            return (
              <Field key={field.id} label={label} required={field.required} htmlFor={inputId}>
                {field.type === "select" ? (
                  <Select
                    id={inputId}
                    value={current}
                    required={field.required}
                    onChange={(event) => setValue(field.id, event.target.value)}
                  >
                    <option value="">Selecione...</option>
                    {(field.options ?? []).map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </Select>
                ) : field.type === "number" ? (
                  <Input
                    id={inputId}
                    type="number"
                    step="any"
                    value={current}
                    required={field.required}
                    onChange={(event) => setValue(field.id, event.target.value)}
                  />
                ) : field.type === "date" ? (
                  <Input
                    id={inputId}
                    type="date"
                    value={current}
                    required={field.required}
                    onChange={(event) => setValue(field.id, event.target.value)}
                  />
                ) : (
                  <Input
                    id={inputId}
                    type="text"
                    maxLength={500}
                    value={current}
                    required={field.required}
                    onChange={(event) => setValue(field.id, event.target.value)}
                  />
                )}
              </Field>
            );
          })}
        </div>
      )}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Grade do detalhe do ativo                                                  */
/* -------------------------------------------------------------------------- */

export function AssetSpecsDetail({ specs }: { specs: AssetSpecItem[] | undefined | null }) {
  const filled = (specs ?? []).filter(
    (spec) => spec.value !== null && spec.value !== undefined && String(spec.value).trim() !== "",
  );
  if (!specs || specs.length === 0) return null;
  return (
    <Card title="Informações técnicas">
      {filled.length === 0 ? (
        <p className="text-sm text-slate-500">Nenhuma informação técnica preenchida.</p>
      ) : (
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {filled.map((spec) => (
            <div key={spec.fieldId} className="min-w-0">
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                {spec.label}
                {spec.unit && spec.type === "number" ? ` (${spec.unit})` : ""}
              </dt>
              <dd className="mt-0.5 break-words text-slate-800">
                {formatSpecValue({ ...spec, unit: spec.type === "number" ? null : spec.unit })}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </Card>
  );
}

/* -------------------------------------------------------------------------- */
/* Gestão dos campos técnicos da categoria                                    */
/* -------------------------------------------------------------------------- */

export function SpecFieldsDialog({
  category,
  onClose,
}: {
  category: { id: string; name: string };
  onClose: () => void;
}) {
  const toast = useToast();
  const [editing, setEditing] = useState<SpecFieldRow | "new" | null>(null);
  const [templateKey, setTemplateKey] = useState("");
  const [applying, setApplying] = useState(false);
  const [applyError, setApplyError] = useState<string | null>(null);
  const state = useAsync(
    () =>
      apiGet<{ items: SpecFieldRow[] }>(
        `/api/assets/categories/${category.id}/spec-fields?includeInactive=1`,
      ),
    [category.id],
  );

  const applyTemplate = async () => {
    if (!templateKey) {
      setApplyError("Selecione um modelo para aplicar.");
      return;
    }
    setApplyError(null);
    setApplying(true);
    try {
      const result = await apiPost<{ created: SpecFieldRow[]; skipped: string[] }>(
        `/api/assets/categories/${category.id}/spec-fields/apply-template`,
        { templateKey },
      );
      toast.success(
        result.created.length > 0
          ? `Modelo aplicado: ${result.created.length} campo(s) criado(s)${
              result.skipped.length > 0 ? `, ${result.skipped.length} já existente(s)` : ""
            }.`
          : "Todos os campos do modelo já existem nesta categoria.",
      );
      setTemplateKey("");
      state.reload();
    } catch (cause) {
      setApplyError(apiErrorMessage(cause));
    } finally {
      setApplying(false);
    }
  };

  const toggle = async (row: SpecFieldRow) => {
    try {
      await apiPatch(`/api/assets/spec-fields/${row.id}`, { isActive: !row.isActive });
      toast.success(row.isActive ? "Campo técnico desativado." : "Campo técnico reativado.");
      state.reload();
    } catch (cause) {
      toast.error(apiErrorMessage(cause));
    }
  };

  const columns: Column<SpecFieldRow>[] = [
    {
      key: "field",
      header: "Campo",
      cell: (row) => (
        <div>
          <p className="font-medium text-slate-800">{row.label}</p>
          <p className="font-mono text-xs text-slate-400">{row.key}</p>
          {!row.isActive ? (
            <span className="mt-1 inline-block">
              <Badge tone="slate">Inativo</Badge>
            </span>
          ) : null}
        </div>
      ),
    },
    {
      key: "type",
      header: "Tipo",
      hideOnMobile: true,
      cell: (row) => (
        <span className="text-slate-600">
          {ASSET_SPEC_FIELD_TYPE_LABELS[row.type]}
          {row.unit ? ` (${row.unit})` : ""}
          {row.type === "select" && row.options ? (
            <span className="mt-0.5 block text-xs text-slate-400">
              {row.options.join(", ")}
            </span>
          ) : null}
        </span>
      ),
    },
    {
      key: "required",
      header: "Obrigatório",
      hideOnMobile: true,
      cell: (row) => (row.required ? <Badge tone="amber">Sim</Badge> : <span className="text-slate-400">Não</span>),
    },
    {
      key: "actions",
      header: "",
      align: "right",
      cell: (row) => (
        <div className="flex items-center justify-end gap-1">
          <Button variant="ghost" size="sm" onClick={() => setEditing(row)}>
            Editar
          </Button>
          <Button variant="ghost" size="sm" onClick={() => void toggle(row)}>
            {row.isActive ? "Desativar" : "Reativar"}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <Dialog
      open
      wide
      title={`Campos técnicos — ${category.name}`}
      description="Campos estruturados do equipamento nesta categoria (texto, número, seleção ou data). Desativar preserva os valores já cadastrados."
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Fechar
          </Button>
          <Button onClick={() => setEditing("new")}>Novo campo</Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <Field label="Usar modelo" htmlFor="specTemplate">
            <div className="flex flex-col gap-2 sm:flex-row">
              <Select
                id="specTemplate"
                value={templateKey}
                onChange={(event) => setTemplateKey(event.target.value)}
              >
                <option value="">Selecione um modelo...</option>
                {ASSET_SPEC_TEMPLATES.map((template) => (
                  <option key={template.key} value={template.key}>
                    {template.label} ({template.fields.length} campos)
                  </option>
                ))}
              </Select>
              <Button variant="secondary" onClick={() => void applyTemplate()} loading={applying}>
                Aplicar modelo
              </Button>
            </div>
          </Field>
          <p className="mt-1 text-xs text-slate-500">
            Aplica apenas os campos que ainda não existem na categoria (idempotente).
          </p>
          {applyError ? (
            <div className="mt-2">
              <Alert tone="red">{applyError}</Alert>
            </div>
          ) : null}
        </div>

        {state.loading && !state.data ? <LoadingBlock /> : null}
        {state.error ? <ErrorBlock message={state.error} onRetry={state.reload} /> : null}
        {state.data ? (
          <Table
            columns={columns}
            rows={state.data.items}
            keyOf={(row) => row.id}
            dense
            empty={
              <EmptyState
                title="Nenhum campo técnico"
                description="Crie um campo ou aplique um modelo pronto (ar-condicionado, computador, periféricos...)."
              />
            }
          />
        ) : null}
      </div>

      {editing ? (
        <SpecFieldFormDialog
          categoryId={category.id}
          field={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            state.reload();
          }}
        />
      ) : null}
    </Dialog>
  );
}

function SpecFieldFormDialog({
  categoryId,
  field,
  onClose,
  onSaved,
}: {
  categoryId: string;
  field: SpecFieldRow | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [label, setLabel] = useState(field?.label ?? "");
  const [type, setType] = useState<SpecFieldRow["type"]>(field?.type ?? "text");
  const [unit, setUnit] = useState(field?.unit ?? "");
  const [required, setRequired] = useState(field?.required ?? false);
  const [optionsText, setOptionsText] = useState((field?.options ?? []).join("\n"));
  const [sortOrder, setSortOrder] = useState(field ? String(field.sortOrder) : "");
  const [isActive, setIsActive] = useState(field?.isActive ?? true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (type !== "select") setOptionsText("");
  }, [type]);

  const submit = async () => {
    setError(null);
    setErrors({});
    setSaving(true);
    const options =
      type === "select"
        ? [...new Set(optionsText.split(/\r?\n/).map((item) => item.trim()).filter(Boolean))]
        : undefined;
    try {
      if (field) {
        await apiPatch(`/api/assets/spec-fields/${field.id}`, {
          label,
          unit: unit.trim() || null,
          required,
          ...(type === "select" ? { options } : {}),
          ...(sortOrder.trim() !== "" ? { sortOrder: Number(sortOrder) || 0 } : {}),
          isActive,
        });
        toast.success("Campo técnico atualizado.");
      } else {
        await apiPost(`/api/assets/categories/${categoryId}/spec-fields`, {
          label,
          type,
          unit: unit.trim() || null,
          required,
          ...(type === "select" ? { options } : {}),
          ...(sortOrder.trim() !== "" ? { sortOrder: Number(sortOrder) || 0 } : {}),
        });
        toast.success("Campo técnico criado.");
      }
      onSaved();
    } catch (cause) {
      setError(apiErrorMessage(cause));
      setErrors(fieldErrors(cause));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open
      title={field ? "Editar campo técnico" : "Novo campo técnico"}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={() => void submit()} loading={saving}>
            Salvar
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error ? <Alert tone="red">{error}</Alert> : null}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field
            label="Nome do campo"
            required
            error={errors.label}
            htmlFor="specFieldLabel"
            className="sm:col-span-2"
          >
            <Input
              id="specFieldLabel"
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              autoFocus
              placeholder="Ex.: Capacidade (BTU/h)"
            />
          </Field>
          <Field
            label="Tipo"
            required
            error={errors.type}
            hint={field ? "O tipo não muda depois de criado." : undefined}
            htmlFor="specFieldType"
          >
            <Select
              id="specFieldType"
              value={type}
              disabled={Boolean(field)}
              onChange={(event) => setType(event.target.value as SpecFieldRow["type"])}
            >
              {(Object.keys(ASSET_SPEC_FIELD_TYPE_LABELS) as SpecFieldRow["type"][]).map((value) => (
                <option key={value} value={value}>
                  {ASSET_SPEC_FIELD_TYPE_LABELS[value]}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label="Unidade (opcional)"
            error={errors.unit}
            htmlFor="specFieldUnit"
            hint="Ex.: BTU/h, GB, CV, polegadas"
          >
            <Input
              id="specFieldUnit"
              value={unit}
              onChange={(event) => setUnit(event.target.value)}
            />
          </Field>
          <Field label="Ordem" error={errors.sortOrder} htmlFor="specFieldSort">
            <Input
              id="specFieldSort"
              type="number"
              min="0"
              value={sortOrder}
              onChange={(event) => setSortOrder(event.target.value)}
              placeholder="Automática"
            />
          </Field>
          <label className="flex items-center gap-2 self-end pb-2 text-sm">
            <input
              type="checkbox"
              className="size-4 rounded border-slate-300 text-brand-700 focus:ring-brand-600"
              checked={required}
              onChange={(event) => setRequired(event.target.checked)}
            />
            Campo obrigatório
          </label>
        </div>
        {type === "select" ? (
          <Field
            label="Opções (uma por linha)"
            required
            error={errors.options}
            htmlFor="specFieldOptions"
            hint="O valor do campo precisará ser uma destas opções."
          >
            <Textarea
              id="specFieldOptions"
              rows={4}
              value={optionsText}
              onChange={(event) => setOptionsText(event.target.value)}
              placeholder={"110V\n127V\n220V\n380V"}
            />
          </Field>
        ) : null}
        {field ? (
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4 rounded border-slate-300 text-brand-700 focus:ring-brand-600"
              checked={isActive}
              onChange={(event) => setIsActive(event.target.checked)}
            />
            Campo ativo (aparece no cadastro do ativo)
          </label>
        ) : null}
      </div>
    </Dialog>
  );
}
