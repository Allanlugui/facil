import { beforeEach, describe, expect, it } from "vitest";
import {
  Api,
  ADMIN_PASSWORD,
  expectError,
  resetDatabase,
  setupAdmin,
  type Actor,
} from "./helpers";

/**
 * Login mobile (Bearer): o app do técnico usa o MESMO token de sessão do
 * cookie web, só muda o transporte. `mobile: true` no login devolve o token
 * no corpo; sem ele, o contrato web permanece idêntico (só cookie + user/app).
 */
describe("27: autenticação mobile por token", () => {
  let admin: Actor;

  beforeEach(async () => {
    await resetDatabase();
    admin = await setupAdmin();
  });

  it("login mobile devolve token que autentica /me via Bearer", async () => {
    const mobile = new Api();
    const login = await mobile.post<{ token: string; user: { email: string } }>(
      "/api/auth/login",
      { email: admin.email, password: ADMIN_PASSWORD, mobile: true },
    );
    expect(login.status).toBe(200);
    expect(login.body.token).toBeTruthy();
    expect(login.body.user.email).toBe(admin.email);

    const me = await mobile.request<{ user: { email: string } }>("GET", "/api/auth/me", {
      headers: { Authorization: `Bearer ${login.body.token}` },
    });
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe(admin.email);
  });

  it("login web continua sem token no corpo e /me sem credencial da 401", async () => {
    const web = new Api();
    const login = await web.post<{ token?: string; user: { email: string } }>("/api/auth/login", {
      email: admin.email,
      password: ADMIN_PASSWORD,
    });
    expect(login.status).toBe(200);
    expect(login.body.token).toBeUndefined();
    expect(login.body.user.email).toBe(admin.email);

    const anon = new Api();
    const me = await anon.get("/api/auth/me");
    expect(me.status).toBe(401);

    const badToken = await anon.request("GET", "/api/auth/me", {
      headers: { Authorization: "Bearer token-invalido-qualquer" },
    });
    expect(badToken.status).toBe(401);
  });

  it("senha errada no login mobile é recusada igual ao web", async () => {
    const mobile = new Api();
    const login = await mobile.post("/api/auth/login", {
      email: admin.email,
      password: "SenhaErrada#999",
      mobile: true,
    });
    expectError(login, "UNAUTHORIZED");
  });
});
