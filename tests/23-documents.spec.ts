import { inflateSync } from "node:zlib";
import { beforeEach, describe, expect, it } from "vitest";
import {
  countRows,
  createProduct,
  createStructure,
  createUser,
  expectError,
  findRoleId,
  resetDatabase,
  seedStock,
  setupAdmin,
  type Actor,
  type Structure,
} from "./helpers";

/**
 * Etapa A (D-79): documentos em PDF de chamados e ordens de serviço.
 *
 * O PDF nasce no servidor com layout próprio, é salvo como anexo do registro
 * e a geração fica auditada. Comentário interno de chamado só entra no PDF
 * para quem tem `tickets.view_all` — o solicitante nunca o vê, nem no
 * documento. Os marcadores são ASCII de propósito: o PDF sai sem compressão
 * de streams e o texto é localizável nos bytes crus.
 */
describe("23: documentos em PDF (impressão profissional)", () => {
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
      description: "Descricao do chamado para o documento.",
      categoryId: "tc_hidraulica",
      locationId: structure.roomId,
      priority: "high",
    });
    expect(created.status).toBe(201);
    return created.body;
  }

  async function pdfTextOf(actor: Actor, attachmentId: string): Promise<string> {
    const res = await actor.api.fetchRaw("GET", `/api/attachments/${attachmentId}`);
    expect(res.status).toBe(200);
    const bytes = Buffer.from(await res.arrayBuffer());
    expect(bytes.subarray(0, 4).toString("latin1")).toBe("%PDF");
    // Os fluxos de conteúdo saem FlateDecode: descomprime cada stream para
    // localizar o texto desenhado (marcadores ASCII sobrevivem ao Tj).
    const raw = bytes.toString("latin1");
    const parts: string[] = [raw];
    const streamRe = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
    let match: RegExpExecArray | null;
    while ((match = streamRe.exec(raw)) !== null) {
      try {
        parts.push(inflateSync(Buffer.from(match[1], "latin1")).toString("latin1"));
      } catch {
        parts.push(match[1]);
      }
    }
    // pdf-lib desenha texto como hex (<434F...> Tj): decodifica para localizar
    // os marcadores.
    const joined = parts.join("\n");
    const decodedHex = joined.replace(/<([0-9A-Fa-f\s]+)>\s*Tj/g, (_m, hex: string) =>
      Buffer.from(hex.replace(/\s+/g, ""), "hex").toString("latin1"),
    );
    return `${joined}\n${decodedHex}`;
  }

  it("gera o PDF do chamado, salva como anexo e nunca expoe comentario interno ao solicitante", async () => {
    const ana = await createActor("Ana Solicitante", "ana.doc@teste.local", requesterRole);
    const manager = await createActor("Gerente Doc", "gerente.doc@teste.local", managerRole);
    const ticket = await openTicket(ana, "Vazamento na copa do terceiro andar");

    const publicComment = await ana.api.post(`/api/tickets/${ticket.id}/comments`, {
      body: "COMENTARIOPUBLICO123: agua pingando desde ontem.",
    });
    expect(publicComment.status).toBe(201);
    const internalComment = await manager.api.post(`/api/tickets/${ticket.id}/comments`, {
      body: "SEGREDOINTERNOFRONT: suspeita de tubulacao rachada.",
      isInternal: true,
    });
    expect(internalComment.status).toBe(201);

    // Identidade institucional cadastrada entra no cabeçalho do documento.
    const configured = await admin.api.patch("/api/settings", {
      values: {
        "company.legal_name": "Empresa Teste Alpha LTDA",
        "company.cnpj": "12345678000190",
      },
    });
    expect(configured.status).toBe(200);

    const generated = await ana.api.post<{
      id: string;
      filename: string;
      mimeType: string;
      sizeBytes: number;
      url: string;
    }>(`/api/documents/tickets/${ticket.id}`, {});
    expect(generated.status).toBe(201);
    expect(generated.body.filename).toBe(`chamado-${ticket.code.toLowerCase()}.pdf`);
    expect(generated.body.mimeType).toBe("application/pdf");
    expect(generated.body.sizeBytes).toBeGreaterThan(1000);

    const row = await countRows(
      "SELECT COUNT(*) AS total FROM attachments WHERE id = ? AND entity_type = 'ticket' AND mime_type = 'application/pdf'",
      [generated.body.id],
    );
    expect(row).toBe(1);
    expect(
      await countRows(
        "SELECT COUNT(*) AS total FROM audit_log WHERE entity_id = ? AND action = 'document.generate'",
        [ticket.id],
      ),
    ).toBe(1);

    // Como solicitante: comentário público e identidade sim, interno nunca.
    // Documento operacional: sem material, sem seção vazia; sem histórico.
    const asRequester = await pdfTextOf(ana, generated.body.id);
    expect(asRequester).toContain("COMENTARIOPUBLICO123");
    expect(asRequester).toContain("Empresa Teste Alpha LTDA");
    expect(asRequester).toContain("12345678000190");
    expect(asRequester).toContain("Unidade Teste");
    expect(asRequester).not.toContain("SEGREDOINTERNOFRONT");
    expect(asRequester).not.toContain("Nenhum material registrado");
    expect(asRequester).not.toContain("Chamado criado");

    // Como gestão (view_all): o interno aparece, identificado como tal.
    const asManager = await manager.api.post<{ id: string }>(`/api/documents/tickets/${ticket.id}`, {});
    expect(asManager.status).toBe(201);
    const managerPdf = await pdfTextOf(manager, asManager.body.id);
    expect(managerPdf).toContain("COMENTARIOPUBLICO123");
    expect(managerPdf).toContain("SEGREDOINTERNOFRONT");
    expect(managerPdf).toContain("nota interna");
  });

  it("outro solicitante nao gera documento de chamado alheio", async () => {
    const ana = await createActor("Ana Solicitante", "ana.doc@teste.local", requesterRole);
    const bruno = await createActor("Bruno Solicitante", "bruno.doc@teste.local", requesterRole);
    const ticket = await openTicket(ana, "Lampada queimada na recepcao");

    const forbidden = await bruno.api.post(`/api/documents/tickets/${ticket.id}`, {});
    expectError(forbidden, "FORBIDDEN");
    expect(
      await countRows("SELECT COUNT(*) AS total FROM attachments WHERE entity_id = ?", [ticket.id]),
    ).toBe(0);
  });

  it("gera o PDF da ordem com checklist, historico e chamado de origem", async () => {
    const ana = await createActor("Ana Solicitante", "ana.doc@teste.local", requesterRole);
    const tech = await createActor("Tecnico Doc", "tecnico.doc@teste.local", techRole);
    const manager = await createActor("Gerente Doc", "gerente.doc@teste.local", managerRole);
    const ticket = await openTicket(ana, "Porta do deposito nao fecha");

    const converted = await manager.api.post<{ workOrder: { id: string; code: string } }>(
      `/api/tickets/${ticket.id}/convert`,
      { assigneeId: tech.id },
    );
    expect(converted.status).toBe(201);
    const woId = converted.body.workOrder.id;

    const etapa = await manager.api.post(`/api/workorders/${woId}/checklist`, {
      label: "EtapaMarcadorAlpha: desmontar a porta",
    });
    expect(etapa.status).toBe(201);
    const comment = await tech.api.post(`/api/workorders/${woId}/comments`, {
      body: "EventoMarcadorBeta: dobradica emperrada no local.",
    });
    expect(comment.status).toBe(201);

    // Material efetivamente consumido aparece na tabela do documento.
    const produto = await createProduct(admin, { name: "FechaduraMatRadical", sku: "MAT-DOC-1" });
    await seedStock(admin, structure.warehouseId, produto, 10);
    const material = await tech.api.post(`/api/workorders/${woId}/materials`, {
      requestKey: "material-doc-os-000001",
      fromLocationId: structure.warehouseId,
      items: [{ productId: produto, qty: 2 }],
    });
    expect(material.status).toBe(201);

    const generated = await manager.api.post<{ id: string; filename: string }>(
      `/api/documents/workorders/${woId}`,
      {},
    );
    expect(generated.status).toBe(201);
    expect(generated.body.filename).toBe(`ordem-${converted.body.workOrder.code.toLowerCase()}.pdf`);

    const pdf = await pdfTextOf(manager, generated.body.id);
    expect(pdf).toContain("ORDEM DE SERVI");
    expect(pdf).toContain(ticket.code);
    expect(pdf).toContain("EtapaMarcadorAlpha");
    // Documento operacional: histórico/comentários de execução não entram.
    expect(pdf).not.toContain("EventoMarcadorBeta");
    expect(pdf).toContain("FechaduraMatRadical");
    expect(pdf).not.toContain("Nenhum material registrado");
    expect(pdf).toContain("ACEITE");

    // Segunda geração: o PDF anterior não se lista como anexo de si mesmo.
    const regenerated = await manager.api.post<{ id: string; filename: string }>(
      `/api/documents/workorders/${woId}`,
      {},
    );
    expect(regenerated.status).toBe(201);
    const pdf2 = await pdfTextOf(manager, regenerated.body.id);
    expect(pdf2).not.toContain(generated.body.filename);

    // Duas gerações auditadas (a inicial e a regeneração do teste acima).
    expect(
      await countRows(
        "SELECT COUNT(*) AS total FROM audit_log WHERE entity_id = ? AND action = 'document.generate'",
        [woId],
      ),
    ).toBe(2);

    // Sem workorders.view, o solicitante não gera (nem baixa) o PDF da OS.
    const forbidden = await ana.api.post(`/api/documents/workorders/${woId}`, {});
    expectError(forbidden, "FORBIDDEN");
  });
});
