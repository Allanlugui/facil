/**
 * Campos técnicos por categoria do ativo (`/api/assets/categories/:id/spec-fields`
 * e `/api/assets/spec-fields/:fieldId`). Montado dentro do router de patrimônio
 * (herda `requireAuth`); leitura com `assets.view`, escrita com `assets.manage`.
 *
 * Toda consulta é escopada por `company_id` da sessão: categoria/campo de outra
 * empresa responde 404. A chave e o tipo do campo são imutáveis após a criação.
 */
import { Hono } from "hono";
import { z } from "zod";
import {
  ASSET_SPEC_FIELD_TYPES,
  findAssetSpecTemplate,
  type AssetSpecFieldType,
} from "@shared/assets";
import { PERMISSIONS } from "@shared/permissions";
import type { AppEnv } from "../types";
import { currentUser, requirePermission } from "../auth";
import { auditStatement, clientInfo } from "../audit";
import { allRows, insertStatement, oneRow, updateStatement } from "../db";
import { badRequest, notFound, parseBody } from "../errors";
import { tenantId } from "../tenant";
import { nowIso, uuid } from "../util";
import {
  loadSpecFieldsForCategory,
  mapSpecFieldRow,
  type AssetSpecFieldRow,
} from "../asset-specs";

const router = new Hono<AppEnv>();

const fieldTypeSchema = z.enum(ASSET_SPEC_FIELD_TYPES);
const optionsSchema = z.array(z.string().trim().min(1, "Opção vazia.").max(80)).max(40).nullish();

const createFieldBody = z.object({
  label: z.string().trim().min(1, "Informe o nome do campo.").max(80),
  type: fieldTypeSchema,
  unit: z.string().trim().max(20).nullish(),
  required: z.boolean().optional(),
  options: optionsSchema,
  sortOrder: z.number().int().min(0).max(100_000).optional(),
});

const updateFieldBody = z.object({
  key: z.string().trim().min(1).max(80).optional(),
  type: fieldTypeSchema.optional(),
  label: z.string().trim().min(1, "Informe o nome do campo.").max(80).optional(),
  unit: z.string().trim().max(20).nullish(),
  required: z.boolean().optional(),
  options: optionsSchema,
  sortOrder: z.number().int().min(0).max(100_000).optional(),
  isActive: z.boolean().optional(),
});

const applyTemplateBody = z.object({
  templateKey: z.string().trim().min(1, "Informe o modelo.").max(60),
});

async function loadCategory(
  db: D1Database,
  companyId: string,
  categoryId: string,
): Promise<{ id: string; code: string; name: string }> {
  const row = await oneRow<{ id: string; code: string; name: string }>(
    db,
    `SELECT id, code, name FROM asset_categories
      WHERE id = ? AND company_id = ? AND deleted_at IS NULL`,
    [categoryId, companyId],
  );
  if (!row) throw notFound("Categoria não encontrada.");
  return row;
}

function normalizeOptions(
  type: AssetSpecFieldType,
  options: string[] | null | undefined,
): { optionsJson: string | null; options: string[] | null } {
  if (type === "select") {
    const list = [
      ...new Set((options ?? []).map((item) => item.trim()).filter((item) => item.length > 0)),
    ];
    if (list.length === 0) {
      throw badRequest("Informe ao menos uma opção para o campo de seleção.");
    }
    return { optionsJson: JSON.stringify(list), options: list };
  }
  if (options !== undefined && options !== null && options.length > 0) {
    throw badRequest("Opções só são aceitas em campos do tipo seleção.");
  }
  return { optionsJson: null, options: null };
}

function slugifyKey(label: string): string {
  const base = label
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  if (base.length === 0) return "campo";
  return /^[0-9]/.test(base) ? `campo_${base}` : base;
}

async function uniqueFieldKey(
  db: D1Database,
  companyId: string,
  categoryId: string,
  base: string,
): Promise<string> {
  const rows = await allRows<{ key: string }>(
    db,
    `SELECT key FROM asset_spec_fields WHERE company_id = ? AND category_id = ?`,
    [companyId, categoryId],
  );
  const taken = new Set(rows.map((row) => row.key));
  if (!taken.has(base)) return base;
  let suffix = 2;
  while (taken.has(`${base}_${suffix}`)) suffix += 1;
  return `${base}_${suffix}`;
}

async function nextSortOrder(
  db: D1Database,
  companyId: string,
  categoryId: string,
): Promise<number> {
  const row = await oneRow<{ max_order: number | null }>(
    db,
    `SELECT MAX(sort_order) AS max_order FROM asset_spec_fields
      WHERE company_id = ? AND category_id = ?`,
    [companyId, categoryId],
  );
  return Number(row?.max_order ?? 0) + 10;
}

router.get("/categories/:id/spec-fields", requirePermission(PERMISSIONS.ASSETS_VIEW), async (c) => {
  const companyId = tenantId(c);
  const categoryId = c.req.param("id");
  await loadCategory(c.env.DB, companyId, categoryId);
  const includeInactive = c.req.query("includeInactive") === "1";
  const rows = await loadSpecFieldsForCategory(c.env.DB, companyId, categoryId, includeInactive);
  return c.json({ items: rows.map(mapSpecFieldRow) });
});

router.post("/categories/:id/spec-fields", requirePermission(PERMISSIONS.ASSETS_MANAGE), async (c) => {
  const user = currentUser(c);
  const companyId = tenantId(c);
  const categoryId = c.req.param("id");
  await loadCategory(c.env.DB, companyId, categoryId);
  const body = await parseBody(c, createFieldBody);
  const { optionsJson } = normalizeOptions(body.type, body.options);
  const key = await uniqueFieldKey(c.env.DB, companyId, categoryId, slugifyKey(body.label));
  const sortOrder = body.sortOrder ?? (await nextSortOrder(c.env.DB, companyId, categoryId));
  const ts = nowIso();
  const id = uuid();
  const data = {
    id,
    company_id: companyId,
    category_id: categoryId,
    key,
    label: body.label,
    type: body.type,
    unit: body.unit?.trim() || null,
    required: body.required ? 1 : 0,
    options_json: optionsJson,
    sort_order: sortOrder,
    is_active: 1,
    created_at: ts,
    updated_at: ts,
  };
  await c.env.DB.batch([
    insertStatement(c.env.DB, "asset_spec_fields", data),
    auditStatement(c.env.DB, {
      actor: { id: user.id, name: user.name },
      module: "assets",
      action: "spec_field_create",
      entityType: "asset_spec_field",
      entityId: id,
      after: data,
      ...clientInfo(c),
    }),
  ]);
  const row = await oneRow<AssetSpecFieldRow>(
    c.env.DB,
    `SELECT * FROM asset_spec_fields WHERE id = ? AND company_id = ?`,
    [id, companyId],
  );
  if (!row) throw notFound("Campo técnico não encontrado.");
  return c.json(mapSpecFieldRow(row), 201);
});

router.patch("/spec-fields/:fieldId", requirePermission(PERMISSIONS.ASSETS_MANAGE), async (c) => {
  const user = currentUser(c);
  const companyId = tenantId(c);
  const fieldId = c.req.param("fieldId");
  const field = await oneRow<AssetSpecFieldRow>(
    c.env.DB,
    `SELECT * FROM asset_spec_fields WHERE id = ? AND company_id = ?`,
    [fieldId, companyId],
  );
  if (!field) throw notFound("Campo técnico não encontrado.");
  const body = await parseBody(c, updateFieldBody);

  if (body.key !== undefined && body.key !== field.key) {
    throw badRequest("A chave do campo não pode ser alterada depois de criada.");
  }
  if (body.type !== undefined && body.type !== field.type) {
    throw badRequest("O tipo do campo não pode ser alterado depois de criado.");
  }

  const mutable =
    body.label !== undefined ||
    body.unit !== undefined ||
    body.required !== undefined ||
    body.options !== undefined ||
    body.sortOrder !== undefined ||
    body.isActive !== undefined;
  if (!mutable) throw badRequest("Nenhum campo para atualizar.");

  let optionsJson: string | null | undefined;
  if (body.options !== undefined) {
    optionsJson = normalizeOptions(field.type, body.options).optionsJson;
  }

  const updated = {
    ...(body.label !== undefined ? { label: body.label } : {}),
    ...(body.unit !== undefined ? { unit: body.unit?.trim() || null } : {}),
    ...(body.required !== undefined ? { required: body.required ? 1 : 0 } : {}),
    ...(optionsJson !== undefined ? { options_json: optionsJson } : {}),
    ...(body.sortOrder !== undefined ? { sort_order: body.sortOrder } : {}),
    ...(body.isActive !== undefined ? { is_active: body.isActive ? 1 : 0 } : {}),
    updated_at: nowIso(),
  };

  await c.env.DB.batch([
    updateStatement(c.env.DB, "asset_spec_fields", field.id, updated, companyId),
    auditStatement(c.env.DB, {
      actor: { id: user.id, name: user.name },
      module: "assets",
      action: "spec_field_update",
      entityType: "asset_spec_field",
      entityId: field.id,
      before: field,
      after: updated,
      ...clientInfo(c),
    }),
  ]);
  const row = await oneRow<AssetSpecFieldRow>(
    c.env.DB,
    `SELECT * FROM asset_spec_fields WHERE id = ? AND company_id = ?`,
    [field.id, companyId],
  );
  if (!row) throw notFound("Campo técnico não encontrado.");
  return c.json(mapSpecFieldRow(row));
});

router.post(
  "/categories/:id/spec-fields/apply-template",
  requirePermission(PERMISSIONS.ASSETS_MANAGE),
  async (c) => {
    const user = currentUser(c);
    const companyId = tenantId(c);
    const categoryId = c.req.param("id");
    const body = await parseBody(c, applyTemplateBody);
    const template = findAssetSpecTemplate(body.templateKey);
    if (!template) throw badRequest("Modelo de campos técnicos inválido.");
    await loadCategory(c.env.DB, companyId, categoryId);

    const existing = await allRows<{ key: string; sort_order: number }>(
      c.env.DB,
      `SELECT key, sort_order FROM asset_spec_fields WHERE company_id = ? AND category_id = ?`,
      [companyId, categoryId],
    );
    const existingKeys = new Set(existing.map((row) => row.key));
    let sortOrder = Math.max(0, ...existing.map((row) => Number(row.sort_order))) + 10;
    const ts = nowIso();
    const statements: D1PreparedStatement[] = [];
    const createdRows: AssetSpecFieldRow[] = [];
    const createdKeys: string[] = [];
    const skipped: string[] = [];

    for (const templateField of template.fields) {
      if (existingKeys.has(templateField.key)) {
        skipped.push(templateField.key);
        continue;
      }
      existingKeys.add(templateField.key);
      const options = templateField.type === "select" ? templateField.options ?? [] : [];
      const data = {
        id: uuid(),
        company_id: companyId,
        category_id: categoryId,
        key: templateField.key,
        label: templateField.label,
        type: templateField.type,
        unit: templateField.unit ?? null,
        required: templateField.required ? 1 : 0,
        options_json: templateField.type === "select" ? JSON.stringify(options) : null,
        sort_order: sortOrder,
        is_active: 1,
        created_at: ts,
        updated_at: ts,
      };
      sortOrder += 10;
      statements.push(insertStatement(c.env.DB, "asset_spec_fields", data));
      createdRows.push(data as AssetSpecFieldRow);
      createdKeys.push(templateField.key);
    }

    if (statements.length > 0) {
      statements.push(
        auditStatement(c.env.DB, {
          actor: { id: user.id, name: user.name },
          module: "assets",
          action: "spec_template_apply",
          entityType: "asset_category",
          entityId: categoryId,
          after: { templateKey: template.key, created: createdKeys, skipped },
          ...clientInfo(c),
        }),
      );
      await c.env.DB.batch(statements);
    }

    return c.json({ created: createdRows.map(mapSpecFieldRow), skipped });
  },
);

export default router;
