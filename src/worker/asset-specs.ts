/**
 * Ficha técnica por categoria do ativo (migration 0044): helpers de leitura,
 * validação e gravação dos campos/valores técnicos.
 *
 * Regras:
 *  - toda consulta é escopada por `company_id` da sessão;
 *  - campo pertence à categoria do ativo e à empresa; o tipo decide o valor
 *    (texto p/ text/select, número finito p/ number, data ISO p/ date);
 *  - valor vazio/null remove a linha do valor;
 *  - campo obrigatório ativo é exigido na criação e na edição mesclada;
 *  - campo desativado nunca apaga valor histórico.
 */
import type { AssetSpecFieldType } from "@shared/assets";
import { allRows } from "./db";
import { badRequest } from "./errors";
import { uuid } from "./util";

export interface AssetSpecFieldRow {
  id: string;
  company_id: string;
  category_id: string;
  key: string;
  label: string;
  type: AssetSpecFieldType;
  unit: string | null;
  required: number;
  options_json: string | null;
  sort_order: number;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export interface AssetSpecValueRow {
  id: string;
  company_id: string;
  asset_id: string;
  field_id: string;
  value_text: string | null;
  value_number: number | null;
  value_date: string | null;
  updated_at: string;
}

export interface AssetSpecView {
  fieldId: string;
  key: string;
  label: string;
  type: AssetSpecFieldType;
  unit: string | null;
  value: string | number | null;
}

export interface MappedSpecField {
  id: string;
  categoryId: string;
  key: string;
  label: string;
  type: AssetSpecFieldType;
  unit: string | null;
  required: boolean;
  options: string[] | null;
  sortOrder: number;
  isActive: boolean;
}

export interface SpecInputItem {
  fieldId: string;
  value: string | number | null;
}

export interface SpecFieldChange {
  fieldId: string;
  empty: boolean;
  valueText: string | null;
  valueNumber: number | null;
  valueDate: string | null;
  display: string | number | null;
}

export function parseSpecOptions(optionsJson: string | null): string[] | null {
  if (!optionsJson) return null;
  try {
    const parsed = JSON.parse(optionsJson) as unknown;
    if (!Array.isArray(parsed)) return null;
    const list = parsed.filter((item): item is string => typeof item === "string");
    return list.length > 0 ? list : null;
  } catch {
    return null;
  }
}

export function mapSpecFieldRow(row: AssetSpecFieldRow): MappedSpecField {
  return {
    id: row.id,
    categoryId: row.category_id,
    key: row.key,
    label: row.label,
    type: row.type,
    unit: row.unit,
    required: Number(row.required) === 1,
    options: parseSpecOptions(row.options_json),
    sortOrder: Number(row.sort_order),
    isActive: Number(row.is_active) === 1,
  };
}

export async function loadSpecFieldsForCategory(
  db: D1Database,
  companyId: string,
  categoryId: string,
  includeInactive: boolean,
): Promise<AssetSpecFieldRow[]> {
  return allRows<AssetSpecFieldRow>(
    db,
    `SELECT * FROM asset_spec_fields
      WHERE company_id = ? AND category_id = ? ${includeInactive ? "" : "AND is_active = 1"}
      ORDER BY sort_order, label, key`,
    [companyId, categoryId],
  );
}

export async function loadAssetSpecValueRows(
  db: D1Database,
  companyId: string,
  assetId: string,
): Promise<AssetSpecValueRow[]> {
  return allRows<AssetSpecValueRow>(
    db,
    `SELECT * FROM asset_spec_values WHERE company_id = ? AND asset_id = ?`,
    [companyId, assetId],
  );
}

function valueFromRow(field: AssetSpecFieldRow, row: AssetSpecValueRow | undefined): string | number | null {
  if (!row) return null;
  if (field.type === "number") return row.value_number ?? null;
  if (field.type === "date") return row.value_date ?? null;
  return row.value_text ?? null;
}

function mapValuesByField(rows: AssetSpecValueRow[]): Map<string, AssetSpecValueRow> {
  return new Map(rows.map((row) => [row.field_id, row]));
}

/**
 * Monta a resposta `specs`: campos ativos sempre (valor pode ser null);
 * campos inativos apenas quando `includeInactiveWithValue` e há valor salvo.
 */
export function buildAssetSpecViews(
  fields: AssetSpecFieldRow[],
  valuesByField: Map<string, AssetSpecValueRow>,
  includeInactiveWithValue: boolean,
): AssetSpecView[] {
  const out: AssetSpecView[] = [];
  for (const field of fields) {
    const row = valuesByField.get(field.id);
    if (Number(field.is_active) !== 1) {
      if (!includeInactiveWithValue || !row) continue;
    }
    out.push({
      fieldId: field.id,
      key: field.key,
      label: field.label,
      type: field.type,
      unit: field.unit,
      value: valueFromRow(field, row),
    });
  }
  return out;
}

export async function loadSpecsForAsset(
  db: D1Database,
  companyId: string,
  assetId: string,
  categoryId: string,
  includeInactiveWithValue: boolean,
): Promise<AssetSpecView[]> {
  const [fields, values] = await Promise.all([
    loadSpecFieldsForCategory(db, companyId, categoryId, true),
    loadAssetSpecValueRows(db, companyId, assetId),
  ]);
  return buildAssetSpecViews(fields, mapValuesByField(values), includeInactiveWithValue);
}

/**
 * Anexa `specs` (somente campos ativos) a uma lista de ativos em duas
 * consultas (campos das categorias + valores dos ativos), sem N+1.
 */
export async function attachSpecsToList<T extends { id: string; category_id: string }>(
  db: D1Database,
  companyId: string,
  rows: T[],
): Promise<Array<T & { specs: AssetSpecView[] }>> {
  if (rows.length === 0) return [];
  const categoryIds = [...new Set(rows.map((row) => row.category_id))];
  const categoryPlaceholders = categoryIds.map(() => "?").join(", ");
  const assetIds = rows.map((row) => row.id);
  const assetPlaceholders = assetIds.map(() => "?").join(", ");

  const [fields, values] = await Promise.all([
    allRows<AssetSpecFieldRow>(
      db,
      `SELECT * FROM asset_spec_fields
        WHERE company_id = ? AND is_active = 1 AND category_id IN (${categoryPlaceholders})
        ORDER BY sort_order, label, key`,
      [companyId, ...categoryIds],
    ),
    allRows<AssetSpecValueRow>(
      db,
      `SELECT * FROM asset_spec_values
        WHERE company_id = ? AND asset_id IN (${assetPlaceholders})`,
      [companyId, ...assetIds],
    ),
  ]);

  const fieldsByCategory = new Map<string, AssetSpecFieldRow[]>();
  for (const field of fields) {
    const list = fieldsByCategory.get(field.category_id) ?? [];
    list.push(field);
    fieldsByCategory.set(field.category_id, list);
  }
  const valuesByAsset = new Map<string, AssetSpecValueRow[]>();
  for (const value of values) {
    const list = valuesByAsset.get(value.asset_id) ?? [];
    list.push(value);
    valuesByAsset.set(value.asset_id, list);
  }

  return rows.map((row) => ({
    ...row,
    specs: buildAssetSpecViews(
      fieldsByCategory.get(row.category_id) ?? [],
      mapValuesByField(valuesByAsset.get(row.id) ?? []),
      false,
    ),
  }));
}

function isValidIsoDate(value: string): boolean {
  const [year, month, day] = value.split("-").map((part) => Number(part));
  if (!year || !month || !day) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

interface NormalizedSpecValue {
  empty: boolean;
  valueText: string | null;
  valueNumber: number | null;
  valueDate: string | null;
  display: string | number | null;
}

const EMPTY_SPEC: NormalizedSpecValue = {
  empty: true,
  valueText: null,
  valueNumber: null,
  valueDate: null,
  display: null,
};

/** Valida e normaliza um valor conforme o tipo do campo. */
export function normalizeSpecInput(field: AssetSpecFieldRow, raw: unknown): NormalizedSpecValue {
  if (raw === null || raw === undefined) return EMPTY_SPEC;
  if (typeof raw === "string" && raw.trim() === "") return EMPTY_SPEC;

  switch (field.type) {
    case "number": {
      const parsed =
        typeof raw === "number"
          ? raw
          : typeof raw === "string"
            ? Number(raw.trim())
            : Number.NaN;
      if (!Number.isFinite(parsed)) {
        throw badRequest(`Valor numérico inválido para "${field.label}".`);
      }
      return {
        empty: false,
        valueText: null,
        valueNumber: parsed,
        valueDate: null,
        display: parsed,
      };
    }
    case "date": {
      if (typeof raw !== "string") {
        throw badRequest(`Data inválida para "${field.label}": use o formato AAAA-MM-DD.`);
      }
      const value = raw.trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !isValidIsoDate(value)) {
        throw badRequest(`Data inválida para "${field.label}": use o formato AAAA-MM-DD.`);
      }
      return { empty: false, valueText: null, valueNumber: null, valueDate: value, display: value };
    }
    case "select": {
      if (typeof raw !== "string") {
        throw badRequest(`Valor inválido para "${field.label}".`);
      }
      const value = raw.trim();
      const options = parseSpecOptions(field.options_json) ?? [];
      if (!options.includes(value)) {
        throw badRequest(`Valor inválido para "${field.label}": use uma das opções cadastradas.`);
      }
      return { empty: false, valueText: value, valueNumber: null, valueDate: null, display: value };
    }
    default: {
      if (typeof raw !== "string" && typeof raw !== "number") {
        throw badRequest(`Valor inválido para "${field.label}".`);
      }
      const value = String(raw).trim();
      if (value.length === 0) return EMPTY_SPEC;
      if (value.length > 500) {
        throw badRequest(`O valor de "${field.label}" deve ter no máximo 500 caracteres.`);
      }
      return { empty: false, valueText: value, valueNumber: null, valueDate: null, display: value };
    }
  }
}

/**
 * Mescla os valores enviados com os existentes (da categoria alvo), valida os
 * campos obrigatórios ativos e devolve as mudanças e o mapa resultante.
 */
export function prepareSpecChanges(
  fields: AssetSpecFieldRow[],
  currentValues: AssetSpecValueRow[],
  input: SpecInputItem[],
  options: { enforceRequired: boolean },
): {
  changes: SpecFieldChange[];
  mergedDisplay: Map<string, string | number>;
} {
  const fieldById = new Map(fields.map((field) => [field.id, field]));
  const mergedDisplay = new Map<string, string | number>();
  for (const row of currentValues) {
    const field = fieldById.get(row.field_id);
    if (!field) continue;
    const value = valueFromRow(field, row);
    if (value !== null) mergedDisplay.set(field.id, value);
  }

  const seen = new Set<string>();
  const changes: SpecFieldChange[] = [];
  for (const item of input) {
    if (seen.has(item.fieldId)) {
      throw badRequest("Campo técnico informado mais de uma vez.");
    }
    seen.add(item.fieldId);
    const field = fieldById.get(item.fieldId);
    if (!field) {
      throw badRequest("Campo técnico não pertence à categoria do ativo.");
    }
    const normalized = normalizeSpecInput(field, item.value);
    if (normalized.empty) {
      mergedDisplay.delete(field.id);
    } else if (normalized.display !== null) {
      mergedDisplay.set(field.id, normalized.display);
    }
    changes.push({
      fieldId: field.id,
      empty: normalized.empty,
      valueText: normalized.valueText,
      valueNumber: normalized.valueNumber,
      valueDate: normalized.valueDate,
      display: normalized.display,
    });
  }

  if (options.enforceRequired) {
    for (const field of fields) {
      if (Number(field.is_active) !== 1 || Number(field.required) !== 1) continue;
      if (!mergedDisplay.has(field.id)) {
        throw badRequest(`Preencha o campo técnico obrigatório: ${field.label}.`, {
          fieldId: field.id,
          key: field.key,
        });
      }
    }
  }

  return { changes, mergedDisplay };
}

/** Mapa label → valor para o payload de auditoria (sem segredos). */
export function specAuditMap(
  fields: AssetSpecFieldRow[],
  mergedDisplay: Map<string, string | number>,
): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const field of fields) {
    const value = mergedDisplay.get(field.id);
    if (value !== undefined) out[field.label] = value;
  }
  return out;
}

export function specChangeStatements(
  db: D1Database,
  companyId: string,
  assetId: string,
  changes: SpecFieldChange[],
  ts: string,
): D1PreparedStatement[] {
  const statements: D1PreparedStatement[] = [];
  for (const change of changes) {
    if (change.empty) {
      statements.push(
        db
          .prepare(
            `DELETE FROM asset_spec_values WHERE company_id = ? AND asset_id = ? AND field_id = ?`,
          )
          .bind(companyId, assetId, change.fieldId),
      );
      continue;
    }
    statements.push(
      db
        .prepare(
          `INSERT INTO asset_spec_values
             (id, company_id, asset_id, field_id, value_text, value_number, value_date, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(asset_id, field_id) DO UPDATE SET
             value_text = excluded.value_text,
             value_number = excluded.value_number,
             value_date = excluded.value_date,
             updated_at = excluded.updated_at`,
        )
        .bind(
          uuid(),
          companyId,
          assetId,
          change.fieldId,
          change.valueText,
          change.valueNumber,
          change.valueDate,
          ts,
        ),
    );
  }
  return statements;
}

export function deleteAllSpecValuesStatement(
  db: D1Database,
  companyId: string,
  assetId: string,
): D1PreparedStatement {
  return db
    .prepare(`DELETE FROM asset_spec_values WHERE company_id = ? AND asset_id = ?`)
    .bind(companyId, assetId);
}
