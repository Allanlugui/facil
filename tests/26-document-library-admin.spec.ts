import { beforeEach, describe, expect, it } from "vitest";
import {
  countRows,
  createStructure,
  createUser,
  expectError,
  findRoleId,
  queryOne,
  resetDatabase,
  setupAdmin,
  type Actor,
  type Structure,
} from "./helpers";

/**
 * Etapa D (D-79): administração da Central de Documentos.
 *
 * Renomear muda só o nome de exibição; arquivar tira da visão ativa sem
 * esconder do registro de origem; excluir é lógico (some de tudo, restaura
 * pela lixeira) e exige confirmação explícita por estar vinculado. Download
 * em lote gera ZIP com as permissões de origem de cada arquivo.
 */
describe("26: central de documentos (administração)", () => {
  let admin: Actor;
  let structure: Structure;
  let requesterRole: string;
  let techRole: string;
  let managerRole: string;

  beforeEach(async () => {
    await resetDatabase();
    admin = await setupAdmin();
    structure = await createStructure(admin);
    requesterRole = await findRoleId("requester");
    techRole = await findRoleId("maintenance_tech");
    managerRole = await findRoleId("facilities_manager");
  });

  async function createActor(name: string, email: string, roleId: string): Promise<Actor> {
    return createUser(admin, { name, email, roleId });
  }

  async function seedTicketWithFile() {
    const manager = await createActor("Gerente Adm", "gerente.adm@teste.local", managerRole);
    const ticket = await manager.api.post<{ id: string; code: string }>("/api/tickets", {
      title: "Chamado da administracao",
      locationId: structure.roomId,
    });
    expect(ticket.status).toBe(201);
    const form = new FormData();
    form.append("file", new File(["conteudo documento adm"], "doc-original.txt", { type: "text/plain" }));
    form.append("entityType", "ticket");
    form.append("entityId", ticket.body.id);
    const uploaded = await manager.api.postRaw<{ id: string }>("/api/attachments", form);
    expect(uploaded.status).toBe(201);
    return { manager, ticket: ticket.body, fileId: uploaded.body.id };
  }

  interface LibItem {
    id: string;
    filename: string;
    displayName: string | null;
    archivedAt: string | null;
    deletedAt: string | null;
  }

  async function findItem(actor: Actor, id: string, status = "active"): Promise<LibItem | undefined> {
    const list = await actor.api.get<{ items: LibItem[] }>(`/api/document-library?status=${status}`);
    return list.body.items.find((i) => i.id === id);
  }

  it("renomeia o nome de exibicao sem tocar no arquivo nem no vinculo", async () => {
    const { manager, fileId } = await seedTicketWithFile();

    const renamed = await manager.api.post<{ displayName: string }>(
      `/api/document-library/${fileId}/rename`,
      { displayName: "Relatorio de vistoria.txt" },
    );
    expect(renamed.status).toBe(200);

    const item = await findItem(manager, fileId);
    expect(item?.displayName).toBe("Relatorio de vistoria.txt");
    expect(item?.filename).toBe("doc-original.txt");

    // Busca encontra pelo nome novo; download continua com o nome original.
    const searched = await manager.api.get<{ items: LibItem[] }>(
      "/api/document-library?search=vistoria",
    );
    expect(searched.body.items.map((i) => i.id)).toContain(fileId);

    const row = await queryOne<{ display_name: string | null }>(
      "SELECT display_name FROM attachments WHERE id = ?",
      [fileId],
    );
    expect(row?.display_name).toBe("Relatorio de vistoria.txt");
    expect(
      await countRows("SELECT COUNT(*) AS total FROM audit_log WHERE action = 'document.rename'"),
    ).toBe(1);
  });

  it("arquiva fora da visao ativa, desarquiva e mantem download na origem", async () => {
    const { manager, ticket, fileId } = await seedTicketWithFile();

    const archived = await manager.api.post<{ archivedAt: string | null }>(
      `/api/document-library/${fileId}/archive`,
      { archived: true },
    );
    expect(archived.status).toBe(200);
    expect(archived.body.archivedAt).toBeTruthy();

    expect(await findItem(manager, fileId)).toBeUndefined();
    expect((await findItem(manager, fileId, "archived"))?.archivedAt).toBeTruthy();

    // Na origem ele continua visível e baixável (arquivar é organização da Central).
    const origin = await manager.api.get<{ items: { id: string }[] }>(
      `/api/attachments?entityType=ticket&entityId=${ticket.id}`,
    );
    expect(origin.body.items.map((i) => i.id)).toContain(fileId);
    const download = await manager.api.fetchRaw("GET", `/api/document-library/${fileId}?download=1`);
    expect(download.status).toBe(200);

    const unarchived = await manager.api.post(`/api/document-library/${fileId}/archive`, {
      archived: false,
    });
    expect(unarchived.status).toBe(200);
    expect((await findItem(manager, fileId))?.id).toBe(fileId);
  });

  it("excluir exige confirmacao, some de tudo e restaura pela lixeira", async () => {
    const { manager, ticket, fileId } = await seedTicketWithFile();

    // Sem force: 409 com o vínculo explicado.
    const refused = await manager.api.request("DELETE", `/api/document-library/${fileId}`, {
      body: {},
    });
    expect(refused.status).toBe(409);

    const deleted = await manager.api.request("DELETE", `/api/document-library/${fileId}`, {
      body: { force: true },
    });
    expect(deleted.status).toBe(200);

    // Some da Central ativa, da lista da origem e do download direto.
    expect(await findItem(manager, fileId)).toBeUndefined();
    expect((await findItem(manager, fileId, "deleted"))?.deletedAt).toBeTruthy();
    const origin = await manager.api.get<{ items: unknown[] }>(
      `/api/attachments?entityType=ticket&entityId=${ticket.id}`,
    );
    expect(origin.body.items).toHaveLength(0);
    const direct = await manager.api.get(`/api/attachments/${fileId}`);
    expect(direct.status).toBe(404);
    const viaLibrary = await manager.api.fetchRaw("GET", `/api/document-library/${fileId}?download=1`);
    expect(viaLibrary.status).toBe(404);

    const restored = await manager.api.post(`/api/document-library/${fileId}/restore`, {});
    expect(restored.status).toBe(200);
    expect((await findItem(manager, fileId))?.id).toBe(fileId);
    const originAgain = await manager.api.get<{ items: { id: string }[] }>(
      `/api/attachments?entityType=ticket&entityId=${ticket.id}`,
    );
    expect(originAgain.body.items.map((i) => i.id)).toContain(fileId);

    expect(
      await countRows("SELECT COUNT(*) AS total FROM audit_log WHERE action = 'document.delete'"),
    ).toBe(1);
    expect(
      await countRows("SELECT COUNT(*) AS total FROM audit_log WHERE action = 'document.restore'"),
    ).toBe(1);
  });

  it("gerencia so com documents.manage", async () => {
    const ana = await createActor("Ana Adm", "ana.adm@teste.local", requesterRole);
    const tech = await createActor("Tecnico Adm", "tecnico.adm@teste.local", techRole);
    const { manager, fileId } = await seedTicketWithFile();

    expectError(
      await tech.api.post(`/api/document-library/${fileId}/rename`, { displayName: "x.txt" }),
      "FORBIDDEN",
    );
    expectError(await ana.api.post(`/api/document-library/${fileId}/archive`, { archived: true }), "FORBIDDEN");
    expectError(
      await tech.api.request("DELETE", `/api/document-library/${fileId}`, { body: { force: true } }),
      "FORBIDDEN",
    );
    // Nada mudou no arquivo.
    const item = await findItem(manager, fileId);
    expect(item?.id).toBe(fileId);
    expect(item?.displayName).toBeNull();
  });

  it("download em lote gera ZIP, audita e exige documents.download", async () => {
    const tech = await createActor("Tecnico Adm", "tecnico.adm@teste.local", techRole);
    const { manager, ticket, fileId } = await seedTicketWithFile();

    const form = new FormData();
    form.append("file", new File(["segundo conteudo zip"], "doc-segundo.txt", { type: "text/plain" }));
    form.append("entityType", "ticket");
    form.append("entityId", ticket.id);
    const second = await manager.api.postRaw<{ id: string }>("/api/attachments", form);
    expect(second.status).toBe(201);

    const zip = await manager.api.request("POST", "/api/document-library/batch-download", {
      body: { ids: [fileId, second.body.id] },
    });
    expect(zip.status).toBe(200);
    expect(zip.headers.get("content-type")).toContain("application/zip");
    expect(Number(zip.headers.get("content-length"))).toBeGreaterThan(200);

    expect(
      await countRows("SELECT COUNT(*) AS total FROM audit_log WHERE action = 'document.download_batch'"),
    ).toBe(1);

    expectError(
      await tech.api.request("POST", "/api/document-library/batch-download", { body: { ids: [fileId] } }),
      "FORBIDDEN",
    );
  });
});
