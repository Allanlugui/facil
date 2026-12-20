import { env } from "cloudflare:test";
import { beforeEach, describe, expect, it } from "vitest";
import {
  countRows,
  createStructure,
  createUser,
  expectError,
  findRoleId,
  resetDatabase,
  setupAdmin,
  type Actor,
  type Structure,
} from "./helpers";

/**
 * Etapa C (D-79): Central de Documentos — consulta.
 *
 * Catálogo somente-leitura sobre `attachments`: permissões próprias
 * (`documents.view`/`documents.download`) validadas no backend e visibilidade
 * por registro de origem (a mesma do download direto). Nenhum arquivo é
 * copiado ou movido.
 */
describe("25: central de documentos (consulta)", () => {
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

  async function openTicket(actor: Actor, title: string): Promise<{ id: string; code: string }> {
    const created = await actor.api.post<{ id: string; code: string }>("/api/tickets", {
      title,
      description: "Detalhes para o teste da central.",
      categoryId: "tc_hidraulica",
      locationId: structure.roomId,
    });
    expect(created.status).toBe(201);
    return created.body;
  }

  async function uploadText(actor: Actor, ticketId: string, filename: string, body: string) {
    const form = new FormData();
    form.append("file", new File([body], filename, { type: "text/plain" }));
    form.append("entityType", "ticket");
    form.append("entityId", ticketId);
    return actor.api.postRaw<{ id: string; filename: string }>("/api/attachments", form);
  }

  interface LibraryItem {
    id: string;
    filename: string;
    entityType: string;
    originCode: string | null;
    generated: boolean;
  }

  it("lista, filtra e baixa com permissao; sem documents.view nem tenta", async () => {
    const ana = await createActor("Ana Solicitante", "ana.lib@teste.local", requesterRole);
    const tech = await createActor("Tecnico Lib", "tecnico.lib@teste.local", techRole);
    const manager = await createActor("Gerente Lib", "gerente.lib@teste.local", managerRole);
    const ticket = await openTicket(ana, "Vazamento na copa");

    const uploaded = await uploadText(manager, ticket.id, "doc-manager.txt", "conteudo do documento");
    expect(uploaded.status).toBe(201);

    const generated = await manager.api.post<{ id: string }>(`/api/documents/tickets/${ticket.id}`, {});
    expect(generated.status).toBe(201);

    const list = await admin.api.get<{ items: LibraryItem[]; total: number }>(
      "/api/document-library?search=doc",
    );
    expect(list.status).toBe(200);
    expect(list.body.items.map((i) => i.filename)).toContain("doc-manager.txt");
    expect(list.body.items.find((i) => i.id === uploaded.body.id)?.originCode).toBe(ticket.code);

    const all = await admin.api.get<{ items: LibraryItem[] }>("/api/document-library");
    expect(all.body.items.find((i) => i.id === generated.body.id)?.generated).toBe(true);

    const filtered = await admin.api.get<{ total: number }>("/api/document-library?entityType=work_order");
    expect(filtered.body.total).toBe(0);

    const stats = await admin.api.get<{
      total: number;
      generatedCount: number;
      uploadedCount: number;
      totalBytes: number;
      byType: { entityType: string; count: number }[];
    }>("/api/document-library/stats");
    expect(stats.status).toBe(200);
    expect(stats.body.total).toBeGreaterThanOrEqual(2);
    expect(stats.body.generatedCount).toBeGreaterThanOrEqual(1);
    expect(stats.body.byType.find((t) => t.entityType === "ticket")?.count).toBeGreaterThanOrEqual(2);

    // Download auditado; prévia dispensa o download=1.
    const preview = await admin.api.fetchRaw("GET", `/api/document-library/${uploaded.body.id}`);
    expect(preview.status).toBe(200);
    const download = await admin.api.fetchRaw(
      "GET",
      `/api/document-library/${uploaded.body.id}?download=1`,
    );
    expect(download.status).toBe(200);
    expect(Buffer.from(await download.arrayBuffer()).toString("utf8")).toContain("conteudo do documento");
    expect(
      await countRows("SELECT COUNT(*) AS total FROM audit_log WHERE action = 'document.download'"),
    ).toBe(1);

    // Sem documents.view/download: 403 no backend, não só menu escondido.
    expectError(await ana.api.get("/api/document-library"), "FORBIDDEN");
    expectError(await tech.api.get("/api/document-library"), "FORBIDDEN");
    expectError(
      await ana.api.fetchRaw("GET", `/api/document-library/${uploaded.body.id}?download=1`).then(async (r) => ({
        status: r.status,
        body: { error: { code: r.status === 403 ? "FORBIDDEN" : "OTHER", message: "" } },
      })),
      "FORBIDDEN",
    );
  });

  it("com documents.view concedido, cada um so enxerga os arquivos dos proprios registros", async () => {
    const ana = await createActor("Ana Solicitante", "ana.lib@teste.local", requesterRole);
    const bruno = await createActor("Bruno Solicitante", "bruno.lib@teste.local", requesterRole);
    const manager = await createActor("Gerente Lib", "gerente.lib@teste.local", managerRole);

    const ticketAna = await openTicket(ana, "Chamado da Ana");
    const ticketBruno = await openTicket(bruno, "Chamado do Bruno");
    await uploadText(manager, ticketAna.id, "doc-da-ana.txt", "arquivo da ana");
    await uploadText(manager, ticketBruno.id, "doc-do-bruno.txt", "arquivo do bruno");

    // Concede a Central ao perfil solicitante SÓ neste cenário (último do arquivo):
    // a visibilidade por origem continua decidindo o que cada um enxerga.
    await env.DB.prepare(
      `INSERT OR IGNORE INTO role_permissions (role_id, permission_code) VALUES (?, 'documents.view'), (?, 'documents.download')`,
    )
      .bind(requesterRole, requesterRole)
      .run();

    const list = await ana.api.get<{ items: LibraryItem[]; total: number }>(
      "/api/document-library?search=doc-",
    );
    expect(list.status).toBe(200);
    const names = list.body.items.map((i) => i.filename);
    expect(names).toContain("doc-da-ana.txt");
    expect(names).not.toContain("doc-do-bruno.txt");

    // E o download do arquivo alheio é recusado na origem.
    const brunoFile = list.body.items.find((i) => i.filename === "doc-do-bruno.txt");
    expect(brunoFile).toBeUndefined();
    const all = await admin.api.get<{ items: LibraryItem[] }>("/api/document-library?search=doc-do-bruno");
    const target = all.body.items[0];
    expect(target).toBeTruthy();
    const denied = await ana.api.fetchRaw("GET", `/api/document-library/${target!.id}?download=1`);
    expect(denied.status).toBe(403);
  });
});
