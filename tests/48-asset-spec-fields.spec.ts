import { env } from "cloudflare:test";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { hashPassword } from "../src/worker/util";
import { computeDeletionCounts, deleteCompanyRows } from "../src/worker/company-delete";
import { CHILD_TABLES, COMPANY_TABLES, exportCompanyArchive } from "../src/worker/company-export";
import {
  Api,
  assert,
  countRows,
  createStructure,
  createUser,
  findRoleId,
  login,
  queryAll,
  queryOne,
  resetDatabase,
  setupAdmin,
  type Actor,
  type Structure,
} from "./helpers";

/**
 * 48: Ficha tecnica por categoria do ativo (migration 0044).
 *
 * Cobre: CRUD de campos com gates (view le / manage escreve / outra empresa 404),
 * chave e tipo imutaveis, modelos prontos idempotentes (duas empresas isoladas),
 * obrigatoriedade transacional (sem linha parcial), validacao por tipo/opcao,
 * mescla na edicao preservando valor de campo desativado, filtro da lista por
 * especificacao, resposta `specs` em criar/editar/detalhe/lista, auditoria com
 * mapa labels->valores e as tabelas novas na exportacao/eliminacao da empresa.
 */

const COMPANY_B_ID = "cmp_spec_b";
const COMPANY_B_EMAIL = "admin.specb@facil.test";
const COMPANY_B_PASSWORD = "EmpresaBSenha#2026";
const COMPANY_C_ID = "cmp_spec_c";
const BASE_TS = "2026-01-01T00:00:00.000Z";

interface SpecFieldItem {
  id: string;
  categoryId: string;
  key: string;
  label: string;
  type: string;
  unit: string | null;
  required: boolean;
  options: string[] | null;
  sortOrder: number;
  isActive: boolean;
}

interface AssetSpecView {
  fieldId: string;
  key: string;
  label: string;
  type: string;
  unit: string | null;
  value: string | number | null;
}

async function cleanupCompany(id: string): Promise<void> {
  await env.DB.batch([
    env.DB.prepare("DELETE FROM asset_spec_values WHERE company_id = ?").bind(id),
    env.DB.prepare("DELETE FROM asset_movements WHERE asset_id IN (SELECT id FROM assets WHERE company_id = ?)").bind(id),
    env.DB.prepare("DELETE FROM assets WHERE company_id = ?").bind(id),
    env.DB.prepare("DELETE FROM asset_spec_fields WHERE company_id = ?").bind(id),
    env.DB.prepare("DELETE FROM asset_categories WHERE company_id = ?").bind(id),
    env.DB.prepare("DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE company_id = ?)").bind(id),
    env.DB.prepare("DELETE FROM role_permissions WHERE role_id IN (SELECT id FROM roles WHERE company_id = ?)").bind(id),
    env.DB.prepare("DELETE FROM audit_log WHERE company_id = ?").bind(id),
    env.DB.prepare("DELETE FROM users WHERE company_id = ?").bind(id),
    env.DB.prepare("DELETE FROM roles WHERE company_id = ?").bind(id),
    env.DB.prepare("DELETE FROM settings WHERE company_id = ?").bind(id),
    env.DB.prepare("DELETE FROM companies WHERE id = ?").bind(id),
  ]);
}

async function seedCompanyB(): Promise<Api> {
  await cleanupCompany(COMPANY_B_ID);
  const hashed = await hashPassword(COMPANY_B_PASSWORD, 1000);
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO companies (id, slug, legal_name, trade_name, status, plan, created_at, updated_at)
       VALUES (?, 'spec-b', 'Empresa B', 'Empresa B', 'active', 'standard', ?, ?)`,
    ).bind(COMPANY_B_ID, BASE_TS, BASE_TS),
    env.DB.prepare(
      `INSERT INTO roles (id, company_id, name, code, description, is_system, is_active, created_at, updated_at)
       VALUES ('role_spec_b', ?, 'Admin', 'admin', 'Admin', 0, 1, ?, ?)`,
    ).bind(COMPANY_B_ID, BASE_TS, BASE_TS),
    env.DB.prepare(`INSERT INTO role_permissions (role_id, permission_code) VALUES ('role_spec_b','assets.view')`),
    env.DB.prepare(`INSERT INTO role_permissions (role_id, permission_code) VALUES ('role_spec_b','assets.manage')`),
    env.DB.prepare(`INSERT INTO role_permissions (role_id, permission_code) VALUES ('role_spec_b','assets.move')`),
    env.DB.prepare(
      `INSERT INTO users (id, company_id, name, email, password_hash, password_salt, password_iterations,
         role_id, is_active, must_change_password, is_platform_admin, created_at, updated_at)
       VALUES ('usr_spec_b', ?, 'Admin B', ?, ?, ?, ?, 'role_spec_b', 1, 0, 0, ?, ?)`,
    ).bind(COMPANY_B_ID, COMPANY_B_EMAIL, hashed.hash, hashed.salt, hashed.iterations, BASE_TS, BASE_TS),
  ]);
  return login(COMPANY_B_EMAIL, COMPANY_B_PASSWORD);
}

async function createCategory(api: Api, code: string, name: string): Promise<string> {
  const response = await api.post<{ id: string }>("/api/assets/categories", { code, name });
  assert(response.status === 201, `categoria ${code}: ${response.status} ${JSON.stringify(response.body)}`);
  return response.body.id;
}

async function listFields(api: Api, categoryId: string, includeInactive = false): Promise<SpecFieldItem[]> {
  const response = await api.get<{ items: SpecFieldItem[] }>(
    `/api/assets/categories/${categoryId}/spec-fields${includeInactive ? "?includeInactive=1" : ""}`,
  );
  assert(response.status === 200, `GET spec-fields: ${response.status} ${JSON.stringify(response.body)}`);
  return response.body.items;
}

async function applyTemplate(api: Api, categoryId: string, templateKey: string) {
  return api.post<{ created: SpecFieldItem[]; skipped: string[] }>(
    `/api/assets/categories/${categoryId}/spec-fields/apply-template`,
    { templateKey },
  );
}

function fieldByKey(fields: SpecFieldItem[], key: string): SpecFieldItem {
  const field = fields.find((item) => item.key === key);
  assert(field, `campo ${key} deveria existir`);
  return field;
}

describe("48: ficha tecnica por categoria do ativo", () => {
  let admin: Actor;
  let structure: Structure;

  beforeEach(async () => {
    await resetDatabase();
    await cleanupCompany(COMPANY_B_ID);
    await cleanupCompany(COMPANY_C_ID);
    admin = await setupAdmin();
    structure = await createStructure(admin);
  });

  afterEach(async () => {
    try {
      await cleanupCompany(COMPANY_B_ID);
      await cleanupCompany(COMPANY_C_ID);
      await resetDatabase();
    } catch {
      // best-effort
    }
  });

  it("CRUD de campos com gates por permissao, chave/tipo imutaveis e isolamento entre empresas", async () => {
    const categoryId = await createCategory(admin.api, "HVAC1", "Ar-condicionado");
    const tech = await createUser(admin, {
      name: "Tecnico leitura",
      email: "tecnico.spec48@facil.test",
      roleId: await findRoleId("maintenance_tech"),
    });

    const emptyRead = await tech.api.get<{ items: SpecFieldItem[] }>(
      `/api/assets/categories/${categoryId}/spec-fields`,
    );
    expect(emptyRead.status).toBe(200);
    expect(emptyRead.body.items).toEqual([]);
    expect((await tech.api.post(`/api/assets/categories/${categoryId}/spec-fields`, { label: "X", type: "text" })).status).toBe(403);
    expect((await applyTemplate(tech.api, categoryId, "ar-condicionado")).status).toBe(403);

    const created = await admin.api.post<SpecFieldItem>(`/api/assets/categories/${categoryId}/spec-fields`, {
      label: "Tensão nominal",
      type: "select",
      options: ["110V", "220V"],
      unit: "V",
    });
    expect(created.status).toBe(201);
    expect(created.body.key).toBe("tensao_nominal");
    expect(created.body.required).toBe(false);

    const duplicate = await admin.api.post<SpecFieldItem>(`/api/assets/categories/${categoryId}/spec-fields`, {
      label: "Tensão nominal",
      type: "select",
      options: ["110V"],
    });
    expect(duplicate.status).toBe(201);
    expect(duplicate.body.key).toBe("tensao_nominal_2");

    const noOptions = await admin.api.post(`/api/assets/categories/${categoryId}/spec-fields`, {
      label: "Tipo",
      type: "select",
    });
    expect(noOptions.status).toBe(400);

    // View le; view nao edita.
    expect((await listFields(tech.api, categoryId)).map((f) => f.key)).toEqual([
      "tensao_nominal",
      "tensao_nominal_2",
    ]);
    expect(
      (await tech.api.patch(`/api/assets/spec-fields/${created.body.id}`, { label: "Outro" })).status,
    ).toBe(403);

    // Chave e tipo imutaveis.
    expect(
      (await admin.api.patch(`/api/assets/spec-fields/${created.body.id}`, { key: "outra" })).status,
    ).toBe(400);
    expect(
      (await admin.api.patch(`/api/assets/spec-fields/${created.body.id}`, { type: "number" })).status,
    ).toBe(400);

    const patched = await admin.api.patch<SpecFieldItem>(`/api/assets/spec-fields/${created.body.id}`, {
      label: "Tensão (V)",
      required: true,
      options: ["110V", "127V", "220V"],
      sortOrder: 1,
    });
    expect(patched.status).toBe(200);
    expect(patched.body).toMatchObject({
      key: "tensao_nominal",
      type: "select",
      label: "Tensão (V)",
      required: true,
      options: ["110V", "127V", "220V"],
      sortOrder: 1,
      isActive: true,
    });

    const deactivated = await admin.api.patch<SpecFieldItem>(`/api/assets/spec-fields/${created.body.id}`, {
      isActive: false,
    });
    expect(deactivated.status).toBe(200);
    expect(deactivated.body.isActive).toBe(false);
    expect((await listFields(admin.api, categoryId)).some((f) => f.id === created.body.id)).toBe(false);
    const allFields = await listFields(admin.api, categoryId, true);
    expect(allFields.find((f) => f.id === created.body.id)?.isActive).toBe(false);

    // Outra empresa: 404 em tudo (categoria e campo).
    const apiB = await seedCompanyB();
    const categoryB = await createCategory(apiB, "SHVAC", "Clima B");
    expect((await apiB.get(`/api/assets/categories/${categoryId}/spec-fields`)).status).toBe(404);
    expect(
      (await apiB.post(`/api/assets/categories/${categoryId}/spec-fields`, { label: "X", type: "text" })).status,
    ).toBe(404);
    expect((await applyTemplate(apiB, categoryId, "ar-condicionado")).status).toBe(404);
    expect(
      (await apiB.patch(`/api/assets/spec-fields/${created.body.id}`, { label: "Invasao" })).status,
    ).toBe(404);
    expect(
      (await apiB.get<{ items: SpecFieldItem[] }>(`/api/assets/categories/${categoryB}/spec-fields`)).status,
    ).toBe(200);
  });

  it("modelos prontos sao idempotentes e isolados por empresa (chaves/linhas proprias)", async () => {
    const catA = await createCategory(admin.api, "HC1", "Ar-condicionado");
    const firstA = await applyTemplate(admin.api, catA, "ar-condicionado");
    expect(firstA.status).toBe(200);
    expect(firstA.body.created.map((f) => f.key)).toEqual([
      "capacidade_btu",
      "tipo",
      "ciclo",
      "gas_refrigerante",
      "tensao",
      "area_atendida_m2",
    ]);
    expect(firstA.body.skipped).toEqual([]);
    const secondA = await applyTemplate(admin.api, catA, "ar-condicionado");
    expect(secondA.status).toBe(200);
    expect(secondA.body.created).toEqual([]);
    expect(secondA.body.skipped).toHaveLength(6);
    const fieldsA = await listFields(admin.api, catA);
    expect(fieldsA).toHaveLength(6);
    expect(fieldByKey(fieldsA, "capacidade_btu")).toMatchObject({
      type: "number",
      unit: "BTU/h",
      required: true,
    });
    expect(fieldByKey(fieldsA, "tipo").options).toEqual([
      "Split",
      "Janela",
      "Cassete",
      "Piso-teto",
      "Multi-split",
    ]);

    const apiB = await seedCompanyB();
    const catB = await createCategory(apiB, "HCB", "Ar-condicionado B");
    const firstB = await applyTemplate(apiB, catB, "ar-condicionado");
    expect(firstB.status).toBe(200);
    expect(firstB.body.created).toHaveLength(6);
    const secondB = await applyTemplate(apiB, catB, "ar-condicionado");
    expect(secondB.body.created).toEqual([]);
    expect(secondB.body.skipped).toHaveLength(6);

    const rows = await queryAll<{ company_id: string; key: string; id: string }>(
      `SELECT company_id, key, id FROM asset_spec_fields WHERE category_id IN (?, ?) ORDER BY company_id, sort_order`,
      [catA, catB],
    );
    expect(rows.filter((r) => r.company_id === "cmp_corpservices")).toHaveLength(6);
    expect(rows.filter((r) => r.company_id === COMPANY_B_ID)).toHaveLength(6);
    const idsA = new Set(rows.filter((r) => r.company_id === "cmp_corpservices").map((r) => r.id));
    const idsB = rows.filter((r) => r.company_id === COMPANY_B_ID).map((r) => r.id);
    expect(idsB.every((id) => !idsA.has(id))).toBe(true);

    // Modelo invalido -> 400.
    expect((await applyTemplate(admin.api, catA, "nao-existe")).status).toBe(400);

    // Modelos de TI disponiveis (computador / perifericos).
    const catIt = await createCategory(admin.api, "IT48", "Computador");
    const computer = await applyTemplate(admin.api, catIt, "computador");
    expect(computer.body.created.map((f) => f.key)).toEqual([
      "tipo_computador",
      "processador",
      "memoria_ram_gb",
      "armazenamento",
      "armazenamento_gb",
      "sistema_operacional",
      "endereco_mac",
    ]);
    const catPer = await createCategory(admin.api, "PER48", "Perifericos");
    const peripheral = await applyTemplate(admin.api, catPer, "perifericos");
    expect(peripheral.body.created.map((f) => f.key)).toEqual([
      "tipo_equipamento",
      "conexao",
      "alimentacao",
      "dpi_maximo",
    ]);
  });

  it("criacao exige campos obrigatorios sem linha parcial e valida tipo/opcao; specs em criar/editar/detalhe/lista", async () => {
    const categoryId = await createCategory(admin.api, "HAC48", "Ar-condicionado 48");
    await applyTemplate(admin.api, categoryId, "ar-condicionado");
    const custom = await admin.api.post<SpecFieldItem>(`/api/assets/categories/${categoryId}/spec-fields`, {
      label: "Observação técnica extra",
      type: "text",
    });
    expect(custom.status).toBe(201);
    const fields = await listFields(admin.api, categoryId);
    const fCap = fieldByKey(fields, "capacidade_btu");
    const fTipo = fieldByKey(fields, "tipo");
    const fCiclo = fieldByKey(fields, "ciclo");
    const fGas = fieldByKey(fields, "gas_refrigerante");
    const fTensao = fieldByKey(fields, "tensao");
    const fArea = fieldByKey(fields, "area_atendida_m2");
    const fObs = fieldByKey(fields, "observacao_tecnica_extra");

    const base = {
      name: "Split Sala 101",
      categoryId,
      locationId: structure.roomId,
    };

    // Sem nenhuma spec obrigatoria: 400 e NADA gravado (transacao).
    const missing = await admin.api.post("/api/assets", base);
    expect(missing.status).toBe(400);
    expect(await countRows("SELECT COUNT(*) AS total FROM assets WHERE company_id = 'cmp_corpservices'")).toBe(0);
    expect(await countRows("SELECT COUNT(*) AS total FROM asset_movements")).toBe(0);
    expect(await countRows("SELECT COUNT(*) AS total FROM asset_spec_values")).toBe(0);
    expect(
      await countRows(
        "SELECT COUNT(*) AS total FROM audit_log WHERE module = 'assets' AND action = 'create'",
      ),
    ).toBe(0);

    // Faltando apenas um obrigatorio: 400.
    const missingOne = await admin.api.post("/api/assets", {
      ...base,
      specValues: [{ fieldId: fCap.id, value: 12000 }],
    });
    expect(missingOne.status).toBe(400);
    expect(await countRows("SELECT COUNT(*) AS total FROM assets")).toBe(0);

    // Tipo/opcao/campo invalidos: 400.
    const invalidNumber = await admin.api.post("/api/assets", {
      ...base,
      specValues: [
        { fieldId: fCap.id, value: "doze mil" },
        { fieldId: fTipo.id, value: "Split" },
      ],
    });
    expect(invalidNumber.status).toBe(400);
    const invalidOption = await admin.api.post("/api/assets", {
      ...base,
      specValues: [
        { fieldId: fCap.id, value: 12000 },
        { fieldId: fTipo.id, value: "Inverter" },
      ],
    });
    expect(invalidOption.status).toBe(400);
    const unknownField = await admin.api.post("/api/assets", {
      ...base,
      specValues: [
        { fieldId: fCap.id, value: 12000 },
        { fieldId: fTipo.id, value: "Split" },
        { fieldId: "field_inexistente", value: "x" },
      ],
    });
    expect(unknownField.status).toBe(400);
    const tooLong = await admin.api.post("/api/assets", {
      ...base,
      specValues: [
        { fieldId: fCap.id, value: 12000 },
        { fieldId: fTipo.id, value: "Split" },
        { fieldId: fObs.id, value: "x".repeat(501) },
      ],
    });
    expect(tooLong.status).toBe(400);
    expect(await countRows("SELECT COUNT(*) AS total FROM assets")).toBe(0);

    // Criacao valida.
    const created = await admin.api.post<{ id: string; code: string; specs: AssetSpecView[] }>(
      "/api/assets",
      {
        ...base,
        specValues: [
          { fieldId: fCap.id, value: 12000 },
          { fieldId: fTipo.id, value: "Split" },
          { fieldId: fCiclo.id, value: "Frio" },
          { fieldId: fGas.id, value: "R32" },
          { fieldId: fTensao.id, value: "220V" },
          { fieldId: fArea.id, value: 30 },
        ],
      },
    );
    assert(created.status === 201, `criar ativo: ${created.status} ${JSON.stringify(created.body)}`);
    expect(created.body.specs).toHaveLength(7);
    expect(created.body.specs.find((s) => s.key === "capacidade_btu")).toMatchObject({
      fieldId: fCap.id,
      label: "Capacidade (BTU/h)",
      type: "number",
      unit: "BTU/h",
      value: 12000,
    });
    expect(created.body.specs.find((s) => s.key === "tipo")?.value).toBe("Split");
    expect(created.body.specs.find((s) => s.key === "observacao_tecnica_extra")?.value).toBeNull();

    const stored = await queryAll<{ field_id: string; value_text: string | null; value_number: number | null }>(
      `SELECT field_id, value_text, value_number FROM asset_spec_values WHERE asset_id = ?`,
      [created.body.id],
    );
    expect(stored).toHaveLength(6);
    expect(stored.find((row) => row.field_id === fCap.id)?.value_number).toBe(12000);
    expect(stored.find((row) => row.field_id === fTipo.id)?.value_text).toBe("Split");

    const detail = await admin.api.get<{ asset: { specs: AssetSpecView[] } }>(
      `/api/assets/${created.body.id}`,
    );
    expect(detail.status).toBe(200);
    expect(detail.body.asset.specs.find((s) => s.key === "capacidade_btu")?.value).toBe(12000);

    const list = await admin.api.get<{ items: Array<{ id: string; specs: AssetSpecView[] }> }>(
      "/api/assets",
    );
    expect(list.status).toBe(200);
    expect(list.body.items[0]?.specs.find((s) => s.key === "tipo")?.value).toBe("Split");

    // Auditoria de criacao inclui o mapa labels -> valores.
    const audit = await queryOne<{ after_json: string }>(
      `SELECT after_json FROM audit_log WHERE module = 'assets' AND action = 'create' AND entity_id = ?`,
      [created.body.id],
    );
    assert(audit, "auditoria de criacao ausente");
    const after = JSON.parse(audit.after_json) as { specs: Record<string, unknown> };
    expect(after.specs["Capacidade (BTU/h)"]).toBe(12000);
    expect(after.specs["Tipo"]).toBe("Split");
    expect(after.specs["Gás refrigerante"]).toBe("R32");
    expect(JSON.stringify(after)).not.toContain("senha");
  });

  it("edicao mescla specs e preserva valor historico de campo desativado", async () => {
    const categoryId = await createCategory(admin.api, "HME48", "Ar-condicionado merge");
    await applyTemplate(admin.api, categoryId, "ar-condicionado");
    const fields = await listFields(admin.api, categoryId);
    const fCap = fieldByKey(fields, "capacidade_btu");
    const fTipo = fieldByKey(fields, "tipo");
    const fCiclo = fieldByKey(fields, "ciclo");
    const fArea = fieldByKey(fields, "area_atendida_m2");

    const created = await admin.api.post<{ id: string }>("/api/assets", {
      name: "Split corredor",
      categoryId,
      locationId: structure.roomId,
      specValues: [
        { fieldId: fCap.id, value: 18000 },
        { fieldId: fTipo.id, value: "Cassete" },
        { fieldId: fCiclo.id, value: "Quente e frio" },
        { fieldId: fArea.id, value: 25 },
      ],
    });
    assert(created.status === 201, "ativo deveria ser criado");
    const assetId = created.body.id;

    // Desativa o campo ciclo: valor historico permanece.
    const deactivated = await admin.api.patch<SpecFieldItem>(
      `/api/assets/spec-fields/${fCiclo.id}`,
      { isActive: false },
    );
    expect(deactivated.status).toBe(200);

    // Edicao parcial nao envia os obrigatorios: mescla preserva os existentes.
    const partial = await admin.api.patch<{ ok: boolean; specs: AssetSpecView[] }>(`/api/assets/${assetId}`, {
      specValues: [{ fieldId: fArea.id, value: 45 }],
    });
    expect(partial.status).toBe(200);
    expect(partial.body.specs.find((s) => s.key === "capacidade_btu")?.value).toBe(18000);
    expect(partial.body.specs.find((s) => s.key === "tipo")?.value).toBe("Cassete");
    expect(partial.body.specs.some((s) => s.key === "ciclo")).toBe(false);

    const detail = await admin.api.get<{ asset: { specs: AssetSpecView[] } }>(`/api/assets/${assetId}`);
    expect(detail.body.asset.specs.find((s) => s.key === "capacidade_btu")?.value).toBe(18000);
    expect(detail.body.asset.specs.find((s) => s.key === "ciclo")?.value).toBe("Quente e frio");
    expect(detail.body.asset.specs.find((s) => s.key === "area_atendida_m2")?.value).toBe(45);

    const list = await admin.api.get<{ items: Array<{ id: string; specs: AssetSpecView[] }> }>(
      "/api/assets",
    );
    const row = list.body.items.find((item) => item.id === assetId);
    expect(row?.specs.some((s) => s.key === "ciclo")).toBe(false);

    // Limpar obrigatorio na edicao: 400 e valor preservado.
    const clearRequired = await admin.api.patch(`/api/assets/${assetId}`, {
      specValues: [{ fieldId: fCap.id, value: "" }],
    });
    expect(clearRequired.status).toBe(400);
    const afterRejected = await admin.api.get<{ asset: { specs: AssetSpecView[] } }>(
      `/api/assets/${assetId}`,
    );
    expect(afterRejected.body.asset.specs.find((s) => s.key === "capacidade_btu")?.value).toBe(18000);

    // Limpar opcional remove a linha do valor.
    const cleared = await admin.api.patch(`/api/assets/${assetId}`, {
      specValues: [{ fieldId: fArea.id, value: null }],
    });
    expect(cleared.status).toBe(200);
    expect(
      await countRows("SELECT COUNT(*) AS total FROM asset_spec_values WHERE asset_id = ? AND field_id = ?", [
        assetId,
        fArea.id,
      ]),
    ).toBe(0);
    const afterClear = await admin.api.get<{ asset: { specs: AssetSpecView[] } }>(
      `/api/assets/${assetId}`,
    );
    expect(afterClear.body.asset.specs.find((s) => s.key === "area_atendida_m2")?.value).toBeNull();
    expect(afterClear.body.asset.specs.find((s) => s.key === "ciclo")?.value).toBe("Quente e frio");

    // Auditoria de edicao inclui o mapa de specs.
    const audits = await queryAll<{ after_json: string }>(
      `SELECT after_json FROM audit_log WHERE module = 'assets' AND action = 'update' AND entity_id = ? ORDER BY created_at`,
      [assetId],
    );
    assert(audits.length >= 2, "auditorias de edicao ausentes");
    expect(audits.some((a) => (a.after_json ?? "").includes("Capacidade (BTU/h)"))).toBe(true);
  });

  it("filtro da lista por especificacao (match exato no tipo) e 400 para campo/valor invalido", async () => {
    const categoryId = await createCategory(admin.api, "HFIL48", "Ar-condicionado filtro");
    await applyTemplate(admin.api, categoryId, "ar-condicionado");
    const fields = await listFields(admin.api, categoryId);
    const fCap = fieldByKey(fields, "capacidade_btu");
    const fTipo = fieldByKey(fields, "tipo");

    for (const [name, btu, tipo] of [
      ["Split 12k", 12000, "Split"],
      ["Cassete 24k", 24000, "Cassete"],
    ] as const) {
      const created = await admin.api.post("/api/assets", {
        name,
        categoryId,
        locationId: structure.roomId,
        specValues: [
          { fieldId: fCap.id, value: btu },
          { fieldId: fTipo.id, value: tipo },
        ],
      });
      assert(created.status === 201, `ativo ${name}`);
    }

    const byNumber = await admin.api.get<{ items: Array<{ name: string }>; total: number }>(
      `/api/assets?specFieldId=${fCap.id}&specValue=24000`,
    );
    expect(byNumber.status).toBe(200);
    expect(byNumber.body.total).toBe(1);
    expect(byNumber.body.items.map((item) => item.name)).toEqual(["Cassete 24k"]);

    const bySelect = await admin.api.get<{ items: Array<{ name: string }>; total: number }>(
      `/api/assets?specFieldId=${fTipo.id}&specValue=${encodeURIComponent("Cassete")}`,
    );
    expect(bySelect.status).toBe(200);
    expect(bySelect.body.total).toBe(1);
    expect(bySelect.body.items[0]?.name).toBe("Cassete 24k");

    const none = await admin.api.get<{ total: number }>(
      `/api/assets?specFieldId=${fTipo.id}&specValue=${encodeURIComponent("Janela")}`,
    );
    expect(none.status).toBe(200);
    expect(none.body.total).toBe(0);

    // Campo invalido / de outra empresa / valor invalido / par incompleto -> 400.
    expect((await admin.api.get(`/api/assets?specFieldId=nao-existe&specValue=1`)).status).toBe(400);
    expect((await admin.api.get(`/api/assets?specFieldId=${fCap.id}&specValue=abc`)).status).toBe(400);
    expect((await admin.api.get(`/api/assets?specFieldId=${fTipo.id}&specValue=Inverter`)).status).toBe(400);
    expect((await admin.api.get(`/api/assets?specFieldId=${fCap.id}`)).status).toBe(400);

    const apiB = await seedCompanyB();
    const catB = await createCategory(apiB, "HFB48", "Filtro B");
    await applyTemplate(apiB, catB, "ar-condicionado");
    const fieldB = fieldByKey(await listFields(apiB, catB), "capacidade_btu");
    expect((await admin.api.get(`/api/assets?specFieldId=${fieldB.id}&specValue=12000`)).status).toBe(400);
  });

  it("equipamento de TI (computador e periferico) usa o mesmo mecanismo generico", async () => {
    const catPc = await createCategory(admin.api, "PC48", "Computador");
    await applyTemplate(admin.api, catPc, "computador");
    const pcFields = await listFields(admin.api, catPc);
    const fTipoPc = fieldByKey(pcFields, "tipo_computador");
    const fProc = fieldByKey(pcFields, "processador");
    const fRam = fieldByKey(pcFields, "memoria_ram_gb");
    const fArm = fieldByKey(pcFields, "armazenamento");
    const fArmGb = fieldByKey(pcFields, "armazenamento_gb");
    const fSo = fieldByKey(pcFields, "sistema_operacional");
    const fMac = fieldByKey(pcFields, "endereco_mac");

    const pc = await admin.api.post<{ id: string; specs: AssetSpecView[] }>("/api/assets", {
      name: "Notebook Dell Latitude 5440",
      categoryId: catPc,
      locationId: structure.roomId,
      specValues: [
        { fieldId: fTipoPc.id, value: "Notebook" },
        { fieldId: fProc.id, value: "Intel Core i7-1365U" },
        { fieldId: fRam.id, value: 16 },
        { fieldId: fArm.id, value: "NVMe" },
        { fieldId: fArmGb.id, value: 512 },
        { fieldId: fSo.id, value: "Windows 11 Pro" },
        { fieldId: fMac.id, value: "AA:BB:CC:DD:EE:FF" },
      ],
    });
    assert(pc.status === 201, `computador: ${pc.status} ${JSON.stringify(pc.body)}`);
    const pcDetail = await admin.api.get<{ asset: { specs: AssetSpecView[] } }>(`/api/assets/${pc.body.id}`);
    expect(pcDetail.body.asset.specs.find((s) => s.key === "processador")?.value).toBe("Intel Core i7-1365U");
    expect(pcDetail.body.asset.specs.find((s) => s.key === "memoria_ram_gb")).toMatchObject({
      value: 16,
      unit: "GB",
    });

    const catPer = await createCategory(admin.api, "PERF48", "Perifericos");
    await applyTemplate(admin.api, catPer, "perifericos");
    const perFields = await listFields(admin.api, catPer);
    const fTipoEq = fieldByKey(perFields, "tipo_equipamento");
    const fConexao = fieldByKey(perFields, "conexao");
    const fDpi = fieldByKey(perFields, "dpi_maximo");
    const mouse = await admin.api.post<{ id: string; specs: AssetSpecView[] }>("/api/assets", {
      name: "Mouse sem fio Logitech",
      categoryId: catPer,
      locationId: structure.roomId,
      specValues: [
        { fieldId: fTipoEq.id, value: "Mouse" },
        { fieldId: fConexao.id, value: "Wireless 2.4 GHz" },
        { fieldId: fDpi.id, value: 1600 },
      ],
    });
    expect(mouse.status).toBe(201);
    expect(mouse.body.specs.find((s) => s.key === "tipo_equipamento")?.value).toBe("Mouse");
    expect(mouse.body.specs.find((s) => s.key === "dpi_maximo")?.value).toBe(1600);
  });

  it("exportacao e eliminacao da empresa incluem asset_spec_fields e asset_spec_values", async () => {
    expect(COMPANY_TABLES).toContain("asset_spec_fields");
    expect(COMPANY_TABLES).toContain("asset_spec_values");
    expect(CHILD_TABLES.some((child) => child.table === "asset_spec_fields")).toBe(false);

    const categoryId = await createCategory(admin.api, "HEX48", "Ar-condicionado export");
    await applyTemplate(admin.api, categoryId, "ar-condicionado");
    const fields = await listFields(admin.api, categoryId);
    const fCap = fieldByKey(fields, "capacidade_btu");
    const fTipo = fieldByKey(fields, "tipo");
    const created = await admin.api.post("/api/assets", {
      name: "Split exportacao",
      categoryId,
      locationId: structure.roomId,
      specValues: [
        { fieldId: fCap.id, value: 9000 },
        { fieldId: fTipo.id, value: "Split" },
      ],
    });
    assert(created.status === 201, "ativo exportacao");

    const exported = await exportCompanyArchive(
      env.DB,
      null,
      {
        id: "cmp_corpservices",
        slug: "corpservices",
        tradeName: "Empresa Teste",
        status: "active",
        plan: "standard",
      },
      "2027-01-01T00:00:00.000Z",
    );
    expect(exported.tableCounts.asset_spec_fields).toBe(6);
    expect(exported.tableCounts.asset_spec_values).toBe(2);

    // Empresa C com campo/valor/ativo reais: preview conta e delete apaga na ordem segura.
    const hashed = await hashPassword("EmpresaCSenha#2026", 1000);
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO companies (id, slug, legal_name, trade_name, status, plan, created_at, updated_at)
         VALUES (?, 'spec-c', 'Empresa C', 'Empresa C', 'suspended', 'standard', ?, ?)`,
      ).bind(COMPANY_C_ID, BASE_TS, BASE_TS),
      env.DB.prepare(
        `INSERT INTO roles (id, company_id, name, code, description, is_system, is_active, created_at, updated_at)
         VALUES ('role_spec_c', ?, 'Admin', 'admin', 'Admin', 0, 1, ?, ?)`,
      ).bind(COMPANY_C_ID, BASE_TS, BASE_TS),
      env.DB.prepare(
        `INSERT INTO users (id, company_id, name, email, password_hash, password_salt, password_iterations,
           role_id, is_active, must_change_password, is_platform_admin, created_at, updated_at)
         VALUES ('usr_spec_c', ?, 'Admin C', 'admin.specc@facil.test', ?, ?, ?, 'role_spec_c', 1, 0, 0, ?, ?)`,
      ).bind(COMPANY_C_ID, hashed.hash, hashed.salt, hashed.iterations, BASE_TS, BASE_TS),
      env.DB.prepare(
        `INSERT INTO asset_categories (id, company_id, code, name, sort_order, is_active, created_at, updated_at)
         VALUES ('ac_spec_c', ?, 'C48', 'Categoria C', 10, 1, ?, ?)`,
      ).bind(COMPANY_C_ID, BASE_TS, BASE_TS),
      env.DB.prepare(
        `INSERT INTO asset_spec_fields (id, company_id, category_id, key, label, type, required, sort_order, is_active, created_at, updated_at)
         VALUES ('asf_spec_c', ?, 'ac_spec_c', 'potencia', 'Potência', 'number', 1, 10, 1, ?, ?)`,
      ).bind(COMPANY_C_ID, BASE_TS, BASE_TS),
      env.DB.prepare(
        `INSERT INTO assets (id, company_id, code, name, category_id, location_id, created_by, created_at, updated_at)
         VALUES ('ast_spec_c', ?, 'PAT-C-1', 'Ativo C', 'ac_spec_c', ?, ?, ?, ?)`,
      ).bind(COMPANY_C_ID, structure.roomId, admin.id, BASE_TS, BASE_TS),
      env.DB.prepare(
        `INSERT INTO asset_spec_values (id, company_id, asset_id, field_id, value_number, updated_at)
         VALUES ('asv_spec_c', ?, 'ast_spec_c', 'asf_spec_c', 500, ?)`,
      ).bind(COMPANY_C_ID, BASE_TS),
    ]);

    const countsBefore = await computeDeletionCounts(env.DB, COMPANY_C_ID);
    expect(countsBefore.tableCounts.asset_spec_fields).toBe(1);
    expect(countsBefore.tableCounts.asset_spec_values).toBe(1);
    expect(countsBefore.tableCounts.assets).toBe(1);

    await deleteCompanyRows(env.DB, COMPANY_C_ID);
    const countsAfter = await computeDeletionCounts(env.DB, COMPANY_C_ID);
    expect(countsAfter.tableCounts.asset_spec_fields).toBe(0);
    expect(countsAfter.tableCounts.asset_spec_values).toBe(0);
    expect(await queryOne("SELECT id FROM companies WHERE id = ?", [COMPANY_C_ID])).toBeNull();
  });
});
