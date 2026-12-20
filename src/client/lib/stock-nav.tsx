import { NavLink, useLocation, useSearchParams } from "react-router-dom";
import { PERMISSIONS } from "@shared/permissions";
import { useSession } from "./session";

/**
 * Navegação interna do módulo Estoque (D-80): Posição, Movimentações,
 * Consumo e Inventário como quatro abas do mesmo módulo.
 *
 * As rotas continuam as de sempre (`/estoque?tab=...`, `/consumo`,
 * `/inventario`) — o que muda é só a apresentação. Cada aba respeita a
 * permissão da sua área: quem não tem `inventory.view` nem vê a aba.
 */
export function StockSubNav() {
  const { can } = useSession();
  const location = useLocation();
  const [params] = useSearchParams();
  const tab = params.get("tab");
  const pathname = location.pathname;

  const items = [
    {
      key: "position",
      label: "Posição do estoque",
      to: "/estoque?tab=position",
      permission: PERMISSIONS.STOCK_VIEW,
      active: pathname === "/estoque" && tab !== "movements",
    },
    {
      key: "movements",
      label: "Movimentações",
      to: "/estoque?tab=movements",
      permission: PERMISSIONS.STOCK_VIEW,
      active: pathname === "/estoque" && tab === "movements",
    },
    {
      key: "consumption",
      label: "Consumo",
      to: "/consumo",
      permission: PERMISSIONS.CONSUMPTION_VIEW,
      active: pathname === "/consumo",
    },
    {
      key: "inventory",
      label: "Inventário",
      to: "/inventario",
      permission: PERMISSIONS.INVENTORY_VIEW,
      active: pathname.startsWith("/inventario"),
    },
  ].filter((item) => can(item.permission));

  if (items.length === 0) return null;

  return (
    <nav
      aria-label="Áreas do módulo Estoque"
      className="mb-4 flex gap-1 overflow-x-auto border-b border-slate-200 pb-px"
    >
      {items.map((item) => (
        <NavLink
          key={item.key}
          to={item.to}
          aria-current={item.active ? "page" : undefined}
          className={`-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium transition-colors duration-150 ${
            item.active
              ? "border-brand-700 text-brand-800"
              : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700"
          }`}
        >
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}
