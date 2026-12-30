/**
 * Ordenação da aba Estrutura › Tipos de local (release 0.31.4).
 *
 * Pedido pontual do titular: nesta aba os tipos de local são organizados
 * automaticamente em ordem alfabética pelo nome — em português, considerando
 * acentos e caixa (`localeCompare` com `"pt-BR"` e `sensitivity: "base"`,
 * pois o `COLLATE NOCASE` do SQLite só cobre ASCII). Ativos aparecem primeiro;
 * dentro de ativos e de inativos a ordem é sempre alfabética.
 *
 * Vale somente para Tipos de local: nenhum outro cadastro (categorias de
 * produto, patrimônio, formas de pagamento, categorias de chamados) usa isto.
 */

export interface SortableLocationType {
  name: string;
  isActive: boolean;
}

export function sortLocationTypesPtBr<T extends SortableLocationType>(list: readonly T[]): T[] {
  return [...list].sort((a, b) => {
    if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
    return a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" });
  });
}
