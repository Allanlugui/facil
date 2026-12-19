import { beforeEach, describe, expect, it } from "vitest";
import {
  countRows,
  createProduct,
  createStructure,
  createUser,
  expectError,
  findRoleId,
  queryOne,
  resetDatabase,
  seedStock,
  setupAdmin,
  type Actor,
  type Structure,
} from "./helpers";

/**
 * Etapa B (D-79): duplicação inteligente de chamados e ordens de serviço.
 *
 * A cópia nasce como registro novo e independente: dados compatíveis são
 * reaproveitados, mas histórico, comentários, consumo, evidências e situação
 * final nunca são copiados — e o original não muda. A origem fica só na
 * auditoria do registro novo (`ticket.duplicate` / `work_order.duplicate`).
 */
describe("24: duplicação inteligente", () => {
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

  it("duplica o chamado sem copiar historico, comentarios ou situacao", async () => {
    const ana = await createActor("Ana Solicitante", "ana.dup@teste.local", requesterRole);
    const manager = await createActor("Gerente Dup", "gerente.dup@teste.local", managerRole);

    const ticket = await ana.api.post<{ id: string; code: string }>("/api/tickets", {
      title: "Porta do deposito nao fecha",
      description: "Dobradica emperrada desde ontem.",
      categoryId: "tc_estrutura",
      locationId: structure.roomId,
      priority: "high",
    });
    expect(ticket.status).toBe(201);
    await ana.api.post(`/api/tickets/${ticket.body.id}/comments`, { body: "Comentario original." });
    await manager.api.post(`/api/tickets/${ticket.body.id}/resolve`, {
      resolution: "Porta ajustada no local.",
    });

    // Rápida: corpo vazio reaproveita os dados compatíveis.
    const copy = await manager.api.post<{ id: string; code: string }>(
      `/api/tickets/${ticket.body.id}/duplicate`,
      {},
    );
    expect(copy.status).toBe(201);
    expect(copy.body.code).not.toBe(ticket.body.code);
    expect(copy.body.id).not.toBe(ticket.body.id);

    const detail = await manager.api.get<{
      ticket: {
        code: string;
        title: string;
        description: string | null;
        categoryId: string | null;
        locationId: string | null;
        priority: string;
        status: string;
        requesterId: string;
        assigneeId: string | null;
        resolution: string | null;
      };
      comments: unknown[];
    }>(`/api/tickets/${copy.body.id}`);
    expect(detail.status).toBe(200);
    expect(detail.body.ticket).toMatchObject({
      title: "Porta do deposito nao fecha",
      description: "Dobradica emperrada desde ontem.",
      categoryId: "tc_estrutura",
      locationId: structure.roomId,
      priority: "high",
      status: "open",
      requesterId: manager.id,
      assigneeId: null,
      resolution: null,
    });
    expect(detail.body.comments).toHaveLength(0);

    // Origem só na auditoria do novo registro; original intacto.
    const audit = await queryOne<{ after_json: string }>(
      "SELECT after_json FROM audit_log WHERE entity_id = ? AND action = 'ticket.duplicate'",
      [copy.body.id],
    );
    expect(audit?.after_json).toContain(ticket.body.id);
    expect(audit?.after_json).toContain(ticket.body.code);
    const original = await queryOne<{ status: string; resolution: string | null }>(
      "SELECT status, resolution FROM tickets WHERE id = ?",
      [ticket.body.id],
    );
    expect(original?.status).toBe("resolved");
    expect(original?.resolution).toContain("ajustada");
    expect(
      await countRows("SELECT COUNT(*) AS total FROM ticket_comments WHERE ticket_id = ?", [ticket.body.id]),
    ).toBe(1);
  });

  it("duplicaçao personalizada do chamado aplica os ajustes", async () => {
    const ana = await createActor("Ana Solicitante", "ana.dup@teste.local", requesterRole);
    const ticket = await ana.api.post<{ id: string; code: string }>("/api/tickets", {
      title: "Ar-condicionado barulhento",
      description: "Ruido alto na sala 12.",
      categoryId: "tc_climatizacao",
      locationId: structure.roomId,
      priority: "normal",
    });
    expect(ticket.status).toBe(201);

    const copy = await ana.api.post<{ id: string; code: string }>(
      `/api/tickets/${ticket.body.id}/duplicate`,
      { title: "Ar-condicionado barulhento — revisao", priority: "urgent" },
    );
    expect(copy.status).toBe(201);

    const detail = await ana.api.get<{ ticket: { title: string; priority: string; description: string | null; status: string } }>(
      `/api/tickets/${copy.body.id}`,
    );
    expect(detail.body.ticket.title).toBe("Ar-condicionado barulhento — revisao");
    expect(detail.body.ticket.priority).toBe("urgent");
    expect(detail.body.ticket.description).toContain("Ruido alto");
    expect(detail.body.ticket.status).toBe("open");
  });

  it("solicitante nao duplica chamado alheio", async () => {
    const ana = await createActor("Ana Solicitante", "ana.dup@teste.local", requesterRole);
    const bruno = await createActor("Bruno Solicitante", "bruno.dup@teste.local", requesterRole);
    const ticket = await ana.api.post<{ id: string }>("/api/tickets", {
      title: "Limpeza da copa",
    });
    expect(ticket.status).toBe(201);

    const forbidden = await bruno.api.post(`/api/tickets/${ticket.body.id}/duplicate`, {});
    expectError(forbidden, "FORBIDDEN");
    expect(await countRows("SELECT COUNT(*) AS total FROM tickets")).toBe(1);
  });

  it("duplica a OS com checklist zerado e sem historico nem consumo", async () => {
    const tech = await createActor("Tecnico Dup", "tecnico.dup@teste.local", techRole);
    const manager = await createActor("Gerente Dup", "gerente.dup@teste.local", managerRole);

    const created = await manager.api.post<{ id: string; code: string }>("/api/workorders", {
      title: "Trocar a dobradica da porta",
      description: "Substituir a dobradica emperrada.",
      locationId: structure.roomId,
      assigneeId: tech.id,
      priority: "high",
      requiresMaterial: true,
      plannedAt: "2026-12-22",
      notes: "Porta tranca por dentro.",
    });
    expect(created.status).toBe(201);
    const woId = created.body.id;

    const item1 = await manager.api.post<{ id: string }>(`/api/workorders/${woId}/checklist`, {
      label: "Desmontar a porta antiga",
    });
    expect(item1.status).toBe(201);
    const item2 = await tech.api.post<{ id: string }>(`/api/workorders/${woId}/checklist`, {
      label: "Instalar a dobradica nova",
    });
    expect(item2.status).toBe(201);
    await manager.api.patch(`/api/workorders/${woId}/checklist/${item1.body.id}`, { done: true });

    const produto = await createProduct(admin, { name: "Dobradiça reforçada", sku: "DOB-DUP-1" });
    await seedStock(admin, structure.warehouseId, produto, 10);
    const used = await tech.api.post(`/api/workorders/${woId}/materials`, {
      requestKey: "material-dup-000001",
      fromLocationId: structure.warehouseId,
      items: [{ productId: produto, qty: 1 }],
    });
    expect(used.status).toBe(201);

    await manager.api.post(`/api/workorders/${woId}/status`, { status: "in_progress" });

    const copy = await tech.api.post<{ id: string; code: string }>(
      `/api/workorders/${woId}/duplicate`,
      {},
    );
    expect(copy.status).toBe(201);
    expect(copy.body.code).not.toBe(created.body.code);

    const detail = await manager.api.get<{
      workOrder: {
        title: string;
        description: string | null;
        priority: string;
        status: string;
        ticketId: string | null;
        parentWorkOrderId: string | null;
        assigneeId: string | null;
        requiresMaterial: boolean;
        plannedAt: string | null;
        notes: string | null;
        materialItemCount: number;
      };
      checklist: { label: string; done: boolean; doneAt: string | null }[];
      materials: unknown[];
      events: { type: string; body: string | null }[];
    }>(`/api/workorders/${copy.body.id}`);
    expect(detail.status).toBe(200);
    expect(detail.body.workOrder).toMatchObject({
      title: "Trocar a dobradica da porta",
      description: "Substituir a dobradica emperrada.",
      priority: "high",
      status: "open",
      ticketId: null,
      parentWorkOrderId: null,
      assigneeId: tech.id,
      requiresMaterial: true,
      plannedAt: "2026-12-22",
      notes: "Porta tranca por dentro.",
      materialItemCount: 0,
    });
    expect(detail.body.checklist.map((i) => i.label)).toEqual([
      "Desmontar a porta antiga",
      "Instalar a dobradica nova",
    ]);
    expect(detail.body.checklist.every((i) => i.done === false && i.doneAt === null)).toBe(true);
    expect(detail.body.materials).toHaveLength(0);
    expect(detail.body.events).toHaveLength(1);
    expect(detail.body.events[0]?.body).toContain(created.body.code);

    const audit = await queryOne<{ after_json: string }>(
      "SELECT after_json FROM audit_log WHERE entity_id = ? AND action = 'work_order.duplicate'",
      [copy.body.id],
    );
    expect(audit?.after_json).toContain(woId);
    expect(audit?.after_json).toContain("checklistCopied");

    // Original intacto: checklist e consumo continuam como estavam.
    const originalDetail = await manager.api.get<{ checklist: unknown[]; materials: unknown[] }>(
      `/api/workorders/${woId}`,
    );
    expect(originalDetail.body.checklist).toHaveLength(2);
    expect(originalDetail.body.materials).toHaveLength(1);
  });

  it("duplicacao personalizada da OS aplica ajustes e respeita permissao", async () => {
    const ana = await createActor("Ana Solicitante", "ana.dup@teste.local", requesterRole);
    const manager = await createActor("Gerente Dup", "gerente.dup@teste.local", managerRole);

    const created = await manager.api.post<{ id: string; code: string }>("/api/workorders", {
      title: "Revisao do gerador",
      locationId: structure.roomId,
    });
    expect(created.status).toBe(201);

    // Sem workorders.create, o solicitante nem tenta.
    const forbidden = await ana.api.post(`/api/workorders/${created.body.id}/duplicate`, {});
    expectError(forbidden, "FORBIDDEN");

    const copy = await manager.api.post<{ id: string; code: string }>(
      `/api/workorders/${created.body.id}/duplicate`,
      { title: "Revisao do gerador — mensal", plannedAt: "2026-12-29" },
    );
    expect(copy.status).toBe(201);

    const detail = await manager.api.get<{ workOrder: { title: string; plannedAt: string | null } }>(
      `/api/workorders/${copy.body.id}`,
    );
    expect(detail.body.workOrder.title).toBe("Revisao do gerador — mensal");
    expect(detail.body.workOrder.plannedAt).toBe("2026-12-29");
  });
});
