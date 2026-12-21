import { beforeEach, describe, expect, it } from "vitest";
import {
  countRows,
  createStructure,
  createUser,
  findRoleId,
  resetDatabase,
  setupAdmin,
  type Actor,
  type Structure,
} from "./helpers";

/**
 * Idempotência de upload (Fase 1 do app, D-79 §4.3): reenviar o mesmo arquivo
 * com a mesma request_key devolve o anexo existente — evidência de campo não
 * duplica quando a rede cai no meio do upload e o app tenta de novo.
 */
describe("28: idempotência de anexos (request_key)", () => {
  let admin: Actor;
  let structure: Structure;
  let managerRole: string;

  beforeEach(async () => {
    await resetDatabase();
    admin = await setupAdmin();
    structure = await createStructure(admin);
    managerRole = await findRoleId("facilities_manager");
  });

  it("reenvio com a mesma request_key devolve o mesmo anexo uma única vez", async () => {
    const manager = await createUser(admin, {
      name: "Gerente Idem",
      email: "gerente.idem@teste.local",
      roleId: managerRole,
    });
    const ticket = await manager.api.post<{ id: string }>("/api/tickets", {
      title: "Chamado da idempotencia",
      locationId: structure.roomId,
    });
    expect(ticket.status).toBe(201);

    const upload = () => {
      const form = new FormData();
      form.append("file", new File(["foto evidencia bytes"], "foto-etapa.jpg", { type: "image/jpeg" }));
      form.append("entityType", "ticket");
      form.append("entityId", ticket.body.id);
      form.append("requestKey", "app-photo-00000001");
      return manager.api.postRaw<{ id: string; idempotentReplay?: boolean }>("/api/attachments", form);
    };

    const first = await upload();
    expect(first.status).toBe(201);
    expect(first.body.idempotentReplay).toBeUndefined();

    const retry = await upload();
    expect(retry.status).toBe(200);
    expect(retry.body.id).toBe(first.body.id);
    expect(retry.body.idempotentReplay).toBe(true);

    expect(
      await countRows("SELECT COUNT(*) AS total FROM attachments WHERE request_key = 'app-photo-00000001'"),
    ).toBe(1);

    // Sem chave, cada envio é um anexo novo (comportamento atual preservado).
    const form = new FormData();
    form.append("file", new File(["foto evidencia bytes"], "foto-etapa.jpg", { type: "image/jpeg" }));
    form.append("entityType", "ticket");
    form.append("entityId", ticket.body.id);
    const noKey = await manager.api.postRaw<{ id: string }>("/api/attachments", form);
    expect(noKey.status).toBe(201);
    expect(noKey.body.id).not.toBe(first.body.id);
  });
});
