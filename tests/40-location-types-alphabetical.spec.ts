import { env } from "cloudflare:test";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { sortLocationTypesPtBr } from "../src/client/lib/structure-order";
import { assert, resetDatabase, setupAdmin, type Actor } from "./helpers";

/**
 * 40: release 0.31.4 - ajuste pontual na aba Estrutura > Tipos de local.
 *
 * Decisão do titular: nesta aba os tipos de local são organizados
 * automaticamente em ordem alfabética pelo nome (português com acentos),
 * sem ordenação manual. O servidor deixa de ordenar por `sort_order` e o
 * cliente aplica `sortLocationTypesPtBr` (pt-BR, ativos primeiro).
 */

const CODES = ["alfa_9401", "zeta_9401"];

interface LocationTypeItem {
  id: string;
  name: string;
  code: string;
  sortOrder: number;
  isActive: boolean;
}

describe("Tipos de local: ordem alfabética automática (0.31.4)", () => {
  it("helper pt-BR ordena acentos/caixa e coloca ativos antes de inativos", () => {
    const input = [
      { name: "Banheiro", isActive: true },
      { name: "Área técnica", isActive: true },
      { name: "almoxarifado", isActive: true },
      { name: "Água", isActive: true },
    ];
    expect(sortLocationTypesPtBr(input).map((item) => item.name)).toEqual([
      "Água",
      "almoxarifado",
      "Área técnica",
      "Banheiro",
    ]);
    // Não altera a lista original.
    expect(input.map((item) => item.name)).toEqual([
      "Banheiro",
      "Área técnica",
      "almoxarifado",
      "Água",
    ]);

    const comInativos = [
      { name: "Zebra", isActive: true },
      { name: "Alpha", isActive: false },
      { name: "área", isActive: true },
    ];
    expect(sortLocationTypesPtBr(comInativos).map((item) => item.name)).toEqual([
      "área",
      "Zebra",
      "Alpha",
    ]);
  });
});

describe("Tipos de local: API sem ordenação manual (0.31.4)", () => {
  let admin: Actor;

  beforeEach(async () => {
    await resetDatabase();
    admin = await setupAdmin({ createStarterStructure: false });
  });

  afterEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await env.DB.prepare(`DELETE FROM location_types WHERE code IN (?, ?)`)
      .bind(CODES[0], CODES[1])
      .run();
  });

  it("GET /location-types ignora sortOrder e devolve ordem alfabética pelo nome", async () => {
    const alfa = await admin.api.post<{ id: string }>("/api/structure/location-types", {
      name: "Alfa de Teste 9401",
      code: CODES[0],
      sortOrder: 900,
    });
    assert(alfa.status === 201, `criar Alfa: ${alfa.status} ${JSON.stringify(alfa.body)}`);

    const zeta = await admin.api.post<{ id: string }>("/api/structure/location-types", {
      name: "Zeta de Teste 9401",
      code: CODES[1],
      sortOrder: 10,
    });
    assert(zeta.status === 201, `criar Zeta: ${zeta.status} ${JSON.stringify(zeta.body)}`);

    const list = await admin.api.get<{ items: LocationTypeItem[] }>("/api/structure/location-types");
    assert(list.status === 200, `listar: ${list.status}`);
    const ours = list.body.items.filter((item) => item.id === alfa.body.id || item.id === zeta.body.id);

    // O de sortOrder 900 (Alfa) vem antes do de sortOrder 10 (Zeta): o
    // servidor deixou de ordenar por `sort_order` e ordena pelo nome.
    expect(ours.map((item) => item.code)).toEqual([CODES[0], CODES[1]]);
    expect(ours.map((item) => item.sortOrder)).toEqual([900, 10]);

    // O cliente reaplica a ordem correta em português (pt-BR) sobre a API.
    expect(sortLocationTypesPtBr(ours).map((item) => item.code)).toEqual([CODES[0], CODES[1]]);

    // Ativos vêm antes de inativos também no helper do cliente.
    const allUi = sortLocationTypesPtBr(list.body.items);
    const firstInactive = allUi.findIndex((item) => !item.isActive);
    if (firstInactive >= 0) {
      expect(allUi.slice(firstInactive).every((item) => !item.isActive)).toBe(true);
    }
  });
});
