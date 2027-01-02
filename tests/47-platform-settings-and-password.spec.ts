import { env } from "cloudflare:test";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { hashPassword } from "../src/worker/util";
import { Api, assert, login, queryAll, queryOne, resetDatabase, type Actor } from "./helpers";

/**
 * 47: Configurações do e-mail da plataforma (`/api/platform/mail-settings`) e
 * troca da própria senha do operador logado (`/api/platform/me/change-password`).
 *
 * Cobre: GET sem segredos; PATCH só Owner grava `mail.*` de cmp_platform e
 * preserva segredo quando o campo vem em branco; admin/support/reader 403 em
 * PATCH (e support/reader 403 no GET); auditoria em cmp_platform sem valores
 * secretos; troca de senha com senha atual errada 401, política aplicada,
 * revogação das OUTRAS sessões, login com a nova senha e auditoria sem senhas.
 */

const PLATFORM_COMPANY_ID = "cmp_platform";
const BASE_TS = "2026-01-01T00:00:00.000Z";
const PASSWORD = "OperadorSenha#2026";
const NEW_PASSWORD = "NovaSenhaPlat#2026";

const OWNER_EMAIL = "titular47@facil.test";
const ADMIN_EMAIL = "gestao47@facil.test";
const SUPPORT_EMAIL = "suporte47@facil.test";
const READER_EMAIL = "leitor47@facil.test";

interface RoleActor extends Actor {
  userId: string;
}

async function seedPlatformUser(
  id: string,
  email: string,
  roleId: string,
  name: string,
): Promise<RoleActor> {
  const hashed = await hashPassword(PASSWORD, 1000);
  await env.DB.prepare(
    `INSERT INTO users
       (id, company_id, name, email, password_hash, password_salt, password_iterations,
        role_id, is_active, must_change_password, is_platform_admin, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 0, 1, ?, ?)`,
  )
    .bind(id, PLATFORM_COMPANY_ID, name, email, hashed.hash, hashed.salt, hashed.iterations, roleId, BASE_TS, BASE_TS)
    .run();
  const api = await login(email, PASSWORD);
  return { api, id, userId: id, email, password: PASSWORD, name };
}

async function setSetting(key: string, value: string): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO settings (company_id, key, value, description, updated_at)
     VALUES (?, ?, ?, '', ?)
     ON CONFLICT(company_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
  )
    .bind(PLATFORM_COMPANY_ID, key, value, BASE_TS)
    .run();
}

async function settingValue(key: string): Promise<string | null> {
  const row = await queryOne<{ value: string }>(
    "SELECT value FROM settings WHERE company_id = ? AND key = ?",
    [PLATFORM_COMPANY_ID, key],
  );
  return row?.value ?? null;
}

async function clearPlatformMailSettings(): Promise<void> {
  await env.DB.prepare(`DELETE FROM settings WHERE company_id = ? AND key LIKE 'mail.%'`)
    .bind(PLATFORM_COMPANY_ID)
    .run();
}

describe("47: mail-settings da plataforma e troca da própria senha", () => {
  let owner: RoleActor;
  let admin: RoleActor;
  let support: RoleActor;
  let reader: RoleActor;

  beforeEach(async () => {
    await resetDatabase();
    await clearPlatformMailSettings();
    owner = await seedPlatformUser("usr_47_owner", OWNER_EMAIL, "role_platform_owner", "Titular 47");
    admin = await seedPlatformUser("usr_47_admin", ADMIN_EMAIL, "role_platform_admin", "Gestao 47");
    support = await seedPlatformUser("usr_47_support", SUPPORT_EMAIL, "role_platform_support", "Suporte 47");
    reader = await seedPlatformUser("usr_47_reader", READER_EMAIL, "role_platform_reader", "Leitor 47");
  });

  afterEach(async () => {
    try {
      await clearPlatformMailSettings();
      await resetDatabase();
    } catch {
      // best-effort
    }
  });

  it("GET /api/platform/mail-settings devolve resumo sem segredos (owner/admin); support e reader 403", async () => {
    await setSetting("mail.enabled", "true");
    await setSetting("mail.provider", "gmail");
    await setSetting("mail.from", "plataforma@facil.test");
    await setSetting("mail.from_name", "Equipe Facil");
    await setSetting("mail.smtp_user", "conta@gmail.com");
    await setSetting("mail.smtp_host", "smtp.exemplo.test");
    await setSetting("mail.smtp_port", "587");
    await setSetting("mail.gmail_app_password", "senha-app-super-secreta");
    await setSetting("mail.api_key", "chave-super-secreta");

    const ownerRes = await owner.api.get<Record<string, unknown>>("/api/platform/mail-settings");
    expect(ownerRes.status).toBe(200);
    expect(ownerRes.body).toMatchObject({
      enabled: true,
      provider: "gmail",
      from: "plataforma@facil.test",
      fromName: "Equipe Facil",
      smtpUser: "conta@gmail.com",
      smtpHost: "smtp.exemplo.test",
      smtpPort: 587,
      passwordConfigured: true,
      apiKeyConfigured: true,
    });
    const ownerText = JSON.stringify(ownerRes.body);
    expect(ownerText).not.toContain("senha-app-super-secreta");
    expect(ownerText).not.toContain("chave-super-secreta");

    const adminRes = await admin.api.get("/api/platform/mail-settings");
    expect(adminRes.status).toBe(200);
    expect((await support.api.get("/api/platform/mail-settings")).status).toBe(403);
    expect((await reader.api.get("/api/platform/mail-settings")).status).toBe(403);
  });

  it("PATCH /api/platform/mail-settings: owner grava mail.* e campo de segredo em branco mantém o atual", async () => {
    const patched = await owner.api.patch<Record<string, unknown>>("/api/platform/mail-settings", {
      enabled: true,
      provider: "gmail",
      from: "plataforma@facil.test",
      fromName: "Facil Plataforma",
      smtpUser: "conta@gmail.com",
      smtpHost: "smtp.exemplo.test",
      smtpPort: 587,
      smtpPassword: "abcd efgh ijkl mnop",
      apiKey: "re_chave_secreta_123",
    });
    expect(patched.status).toBe(200);
    expect(patched.body).toMatchObject({
      enabled: true,
      provider: "gmail",
      from: "plataforma@facil.test",
      fromName: "Facil Plataforma",
      smtpUser: "conta@gmail.com",
      smtpHost: "smtp.exemplo.test",
      smtpPort: 587,
      passwordConfigured: true,
      apiKeyConfigured: true,
    });
    const patchedText = JSON.stringify(patched.body);
    expect(patchedText).not.toContain("abcdefghijklmnop");
    expect(patchedText).not.toContain("re_chave_secreta_123");

    expect(await settingValue("mail.enabled")).toBe("true");
    expect(await settingValue("mail.provider")).toBe("gmail");
    expect(await settingValue("mail.from")).toBe("plataforma@facil.test");
    expect(await settingValue("mail.from_name")).toBe("Facil Plataforma");
    expect(await settingValue("mail.smtp_user")).toBe("conta@gmail.com");
    expect(await settingValue("mail.smtp_host")).toBe("smtp.exemplo.test");
    expect(await settingValue("mail.smtp_port")).toBe("587");
    // Espaços da senha de app são removidos na gravação.
    expect(await settingValue("mail.gmail_app_password")).toBe("abcdefghijklmnop");
    expect(await settingValue("mail.api_key")).toBe("re_chave_secreta_123");

    // Segundos em branco: segredo preservado, demais campos atualizados.
    const kept = await owner.api.patch<Record<string, unknown>>("/api/platform/mail-settings", {
      fromName: "Outro Nome",
      smtpPassword: "",
      apiKey: "   ",
    });
    expect(kept.status).toBe(200);
    expect(kept.body).toMatchObject({
      fromName: "Outro Nome",
      passwordConfigured: true,
      apiKeyConfigured: true,
    });
    expect(await settingValue("mail.gmail_app_password")).toBe("abcdefghijklmnop");
    expect(await settingValue("mail.api_key")).toBe("re_chave_secreta_123");

    const auditRows = await queryAll<{ action: string; after_json: string | null; company_id: string }>(
      `SELECT action, after_json, company_id FROM audit_log
        WHERE action = 'platform.mail_settings.updated' ORDER BY created_at DESC`,
    );
    expect(auditRows.length).toBeGreaterThanOrEqual(2);
    for (const row of auditRows) {
      expect(row.company_id).toBe(PLATFORM_COMPANY_ID);
      const serialized = row.after_json ?? "";
      expect(serialized).not.toContain("abcdefghijklmnop");
      expect(serialized).not.toContain("re_chave_secreta_123");
      expect(serialized).not.toContain("abcd efgh");
    }

    const invalid = await owner.api.patch("/api/platform/mail-settings", { from: "nao-e-email" });
    expect(invalid.status).toBe(400);
  });

  it("PATCH /api/platform/mail-settings é exclusivo do Owner (admin/support/reader 403 sem gravar)", async () => {
    await setSetting("mail.from_name", "Original");
    for (const actor of [admin, support, reader]) {
      const response = await actor.api.patch("/api/platform/mail-settings", { fromName: "Tentativa" });
      expect(response.status).toBe(403);
    }
    expect(await settingValue("mail.from_name")).toBe("Original");
  });

  it("POST /api/platform/me/change-password: senha atual errada 401; troca revoga as OUTRAS sessões e audita sem senhas", async () => {
    const secondSession = await login(OWNER_EMAIL, PASSWORD);
    expect((await secondSession.get("/api/auth/me")).status).toBe(200);

    const wrong = await owner.api.post<{ error: { code: string } }>(
      "/api/platform/me/change-password",
      { currentPassword: "SenhaErrada#000000", newPassword: NEW_PASSWORD },
    );
    expect(wrong.status).toBe(401);

    const same = await owner.api.post("/api/platform/me/change-password", {
      currentPassword: PASSWORD,
      newPassword: PASSWORD,
    });
    expect(same.status).toBe(400);

    const containsEmail = await owner.api.post("/api/platform/me/change-password", {
      currentPassword: PASSWORD,
      newPassword: "SenhaComTitular47#2026",
    });
    expect(containsEmail.status).toBe(400);

    const short = await owner.api.post("/api/platform/me/change-password", {
      currentPassword: PASSWORD,
      newPassword: "curta123",
    });
    expect([400, 422]).toContain(short.status);

    const ok = await owner.api.post<{ ok: boolean }>("/api/platform/me/change-password", {
      currentPassword: PASSWORD,
      newPassword: NEW_PASSWORD,
    });
    expect(ok.status).toBe(200);
    expect(ok.body.ok).toBe(true);

    // Sessão atual segue válida no Facil; as demais foram revogadas.
    expect((await owner.api.get("/api/auth/me")).status).toBe(200);
    expect((await secondSession.get("/api/auth/me")).status).toBe(401);

    // Senha antiga não entra mais; a nova sim.
    const oldLoginClient = new Api();
    const oldLogin = await oldLoginClient.post("/api/auth/login", {
      email: OWNER_EMAIL,
      password: PASSWORD,
    });
    expect(oldLogin.status).toBe(401);
    const newSession = await login(OWNER_EMAIL, NEW_PASSWORD);
    expect((await newSession.get("/api/auth/me")).status).toBe(200);

    const audit = await queryOne<{ company_id: string; after_json: string | null }>(
      `SELECT company_id, after_json FROM audit_log
        WHERE action = 'me.change_password' AND entity_id = ? ORDER BY created_at DESC LIMIT 1`,
      [owner.userId],
    );
    assert(audit, "linha de auditoria da troca de senha deveria existir");
    expect(audit.company_id).toBe(PLATFORM_COMPANY_ID);
    const serialized = audit.after_json ?? "";
    expect(serialized).not.toContain(PASSWORD);
    expect(serialized).not.toContain(NEW_PASSWORD);
  });
});
