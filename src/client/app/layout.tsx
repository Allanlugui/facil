import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { PERMISSIONS } from "@shared/permissions";
import type { Paginated } from "@shared/types";
import { apiGet, apiPost, apiDelete, apiErrorMessage } from "../lib/api";
import { formatRelative } from "../lib/format";
import { useSession } from "../lib/session";
import { Logo, LogoMark, useDarkSurface } from "../lib/brand";
import { useAppVersion } from "../lib/version";
import {
  BellIcon,
  BoxIcon,
  Button,
  CartIcon,
  ChevronIcon,
  CloseIcon,
  GearIcon,
  HelpIcon,
  HomeIcon,
  LogoutIcon,
  MenuIcon,
  Spinner,
  TagIcon,
  TicketIcon,
  WrenchIcon,
} from "../lib/ui";
import { useToast } from "../lib/ui";

interface NavItem {
  to: string;
  label: string;
  /** Sem permissão definida, o item aparece para qualquer usuário logado. */
  permission?: string;
  /** Basta possuir uma das permissões (porta única de módulo, ex.: Estoque). */
  anyOf?: readonly string[];
  /** Rotas que mantêm este item destacado (módulo com áreas internas). */
  activePrefixes?: readonly string[];
  icon: ReactNode;
  end?: boolean;
}

/**
 * Porta única do módulo Estoque (D-80): Posição, Movimentações, Consumo e
 * Inventário vivem dentro dele; o item aparece para quem tem qualquer uma
 * das permissões do conjunto e fica destacado nas rotas das quatro áreas.
 */
const STOCK_MODULE_ITEM: NavItem = {
  to: "/estoque",
  label: "Estoque",
  anyOf: [PERMISSIONS.STOCK_VIEW, PERMISSIONS.CONSUMPTION_VIEW, PERMISSIONS.INVENTORY_VIEW],
  activePrefixes: ["/estoque", "/consumo", "/inventario"],
  icon: <BoxIcon />,
};

const OPERATION_NAV: NavItem[] = [
  { to: "/", label: "Painel", permission: PERMISSIONS.DASHBOARD_VIEW, icon: <HomeIcon />, end: true },
  STOCK_MODULE_ITEM,
  { to: "/patrimonio", label: "Patrimônio", permission: PERMISSIONS.ASSETS_VIEW, icon: <TagIcon /> },
  { to: "/chamados", label: "Chamados", permission: PERMISSIONS.TICKETS_VIEW, icon: <TicketIcon /> },
  { to: "/ordens", label: "Ordens de serviço", permission: PERMISSIONS.WORKORDERS_VIEW, icon: <WrenchIcon /> },
  { to: "/compras", label: "Compras", permission: PERMISSIONS.PURCHASES_VIEW, icon: <CartIcon /> },
  { to: "/ajuda", label: "Suporte", icon: <HelpIcon /> },
];

/**
 * Menu do técnico (F-20): a rotina de execução vem primeiro — suas ordens,
 * chamados, material —, sem inventário nem compras na frente.
 */
const TECH_NAV: NavItem[] = [
  { to: "/", label: "Meu painel", permission: PERMISSIONS.DASHBOARD_VIEW, icon: <HomeIcon />, end: true },
  { to: "/chamados", label: "Chamados", permission: PERMISSIONS.TICKETS_VIEW, icon: <TicketIcon /> },
  { to: "/ordens", label: "Ordens de serviço", permission: PERMISSIONS.WORKORDERS_VIEW, icon: <WrenchIcon /> },
  STOCK_MODULE_ITEM,
  { to: "/patrimonio", label: "Patrimônio", permission: PERMISSIONS.ASSETS_VIEW, icon: <TagIcon /> },
  { to: "/ajuda", label: "Suporte", icon: <HelpIcon /> },
];

/** Menu do solicitante (F-20): só o que ele faz — abrir e acompanhar chamados. */
const REQUESTER_NAV: NavItem[] = [
  { to: "/", label: "Início", permission: PERMISSIONS.DASHBOARD_VIEW, icon: <HomeIcon />, end: true },
  { to: "/chamados", label: "Meus chamados", permission: PERMISSIONS.TICKETS_VIEW, icon: <TicketIcon /> },
  { to: "/ajuda", label: "Suporte", icon: <HelpIcon /> },
];

/** Menu do comprador (F-20 fase 2): compras e recebimentos na frente. */
const BUYER_NAV: NavItem[] = [
  { to: "/", label: "Início", permission: PERMISSIONS.DASHBOARD_VIEW, icon: <HomeIcon />, end: true },
  { to: "/compras", label: "Compras", permission: PERMISSIONS.PURCHASES_VIEW, icon: <CartIcon /> },
  { to: "/ajuda", label: "Suporte", icon: <HelpIcon /> },
];

/** Menu do estoque (F-20 fase 2): saldos, consumo e inventário na frente. */
const STOCK_NAV: NavItem[] = [
  { to: "/", label: "Meu painel", permission: PERMISSIONS.DASHBOARD_VIEW, icon: <HomeIcon />, end: true },
  STOCK_MODULE_ITEM,
  { to: "/patrimonio", label: "Patrimônio", permission: PERMISSIONS.ASSETS_VIEW, icon: <TagIcon /> },
  { to: "/chamados", label: "Chamados", permission: PERMISSIONS.TICKETS_VIEW, icon: <TicketIcon /> },
  { to: "/compras", label: "Compras", permission: PERMISSIONS.PURCHASES_VIEW, icon: <CartIcon /> },
  { to: "/ajuda", label: "Suporte", icon: <HelpIcon /> },
];

/** Menu da limpeza (F-20 fase 2): consumo, inventário (líder) e chamados. */
const CLEANING_NAV: NavItem[] = [
  { to: "/", label: "Meu painel", permission: PERMISSIONS.DASHBOARD_VIEW, icon: <HomeIcon />, end: true },
  STOCK_MODULE_ITEM,
  { to: "/patrimonio", label: "Patrimônio", permission: PERMISSIONS.ASSETS_VIEW, icon: <TagIcon /> },
  { to: "/chamados", label: "Chamados", permission: PERMISSIONS.TICKETS_VIEW, icon: <TicketIcon /> },
  { to: "/ajuda", label: "Suporte", icon: <HelpIcon /> },
];

/** Menu da recepção (F-20 fase 2 + D-30): chamados do posto e consumo dos itens usados. */
const RECEPTION_NAV: NavItem[] = [
  { to: "/", label: "Início", permission: PERMISSIONS.DASHBOARD_VIEW, icon: <HomeIcon />, end: true },
  STOCK_MODULE_ITEM,
  { to: "/patrimonio", label: "Patrimônio", permission: PERMISSIONS.ASSETS_VIEW, icon: <TagIcon /> },
  { to: "/chamados", label: "Chamados", permission: PERMISSIONS.TICKETS_VIEW, icon: <TicketIcon /> },
  { to: "/ajuda", label: "Suporte", icon: <HelpIcon /> },
];

/** Menu e título da seção conforme o perfil; sem perfil especial, visão geral. */
function navForRole(roleCode: string | undefined): { title: string; items: NavItem[] } {
  switch (roleCode) {
    case "maintenance_tech":
      return { title: "Meu dia", items: TECH_NAV };
    case "requester":
      return { title: "Meus serviços", items: REQUESTER_NAV };
    case "buyer":
      return { title: "Compras", items: BUYER_NAV };
    case "stock_keeper":
      return { title: "Estoque e suprimentos", items: STOCK_NAV };
    case "cleaning_lead":
    case "cleaning_staff":
      return { title: "Limpeza", items: CLEANING_NAV };
    case "receptionist":
      return { title: "Recepção", items: RECEPTION_NAV };
    default:
      return { title: "Operação", items: OPERATION_NAV };
  }
}

/**
 * Áreas administrativas vivem dentro de Configurações (F-18): uma única porta
 * no menu lateral; as páginas continuam com suas próprias permissões e URLs.
 */
const SETTINGS_NAV: NavItem[] = [
  { to: "/configuracoes", label: "Configurações", icon: <GearIcon /> },
];

/** Quem enxerga a porta de Configurações: configurações ou qualquer área administrativa. */
const SETTINGS_ACCESS = [
  PERMISSIONS.SETTINGS_VIEW,
  PERMISSIONS.CATALOG_VIEW,
  PERMISSIONS.STRUCTURE_VIEW,
  PERMISSIONS.REPORTS_VIEW,
  PERMISSIONS.AUDIT_VIEW,
  PERMISSIONS.USERS_VIEW,
] as const;

/** Fecha ao clicar fora (menus do topo). */
function useClickOutside(onOutside: () => void, active: boolean) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!active) return;
    const listener = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) onOutside();
    };
    document.addEventListener("mousedown", listener);
    return () => document.removeEventListener("mousedown", listener);
  }, [active, onOutside]);
  return ref;
}

export function AppShell() {
  const { user, app, can, canAny, logout, mustChangePassword } = useSession();
  const nav = navForRole(user?.roleCode);
  const navigate = useNavigate();
  const location = useLocation();
  const version = useAppVersion();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  // Tooltip do modo recolhido: mostra o nome do item ao passar o mouse.
  const [navTip, setNavTip] = useState<{ label: string; top: number } | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("facil.sidebarCollapsed") === "true";
    }
    return false;
  });
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const asideRef = useRef<HTMLElement | null>(null);
  // Menu aberto (0.31.5): largura automática = maior entre o item mais largo
  // do menu e o cabeçalho com a logo atual (altura 52px) + seta de recolher.
  // Placeholder até o useLayoutEffect medir antes da primeira pintura.
  const [expandedWidth, setExpandedWidth] = useState<{ total: number; logo: number }>({
    total: 208,
    logo: 148,
  });

  const measureExpanded = useCallback(() => {
    const aside = asideRef.current;
    if (!aside || sidebarCollapsed) return;
    const head = aside.querySelector<HTMLElement>(".facil-sidebar-head");
    const navEl = aside.querySelector<HTMLElement>("nav");
    if (!head || !navEl) return;

    // 1) Itens do menu: clona no offscreen cada link inteiro com o rótulo
    //    visível em nowrap e mede a largura natural (fonte, ícone, gap,
    //    paddings reais). O maior link dita a largura mínima do menu.
    let widestLink = 0;
    const links = Array.from(
      aside.querySelectorAll<HTMLElement>(".facil-sidebar-nav-item .nav-link"),
    );
    if (links.length > 0) {
      const probe = document.createElement("div");
      probe.style.cssText =
        "position:fixed;left:-99999px;top:0;visibility:hidden;width:max-content;pointer-events:none;";
      document.body.appendChild(probe);
      try {
        for (const link of links) {
          const clone = link.cloneNode(true) as HTMLElement;
          clone.style.width = "max-content";
          clone.style.maxWidth = "none";
          clone.style.minWidth = "0";
          clone.style.pointerEvents = "none";
          const label = clone.querySelector<HTMLElement>(".nav-label");
          if (label) {
            label.style.maxWidth = "none";
            label.style.width = "auto";
            label.style.whiteSpace = "nowrap";
            label.style.overflow = "visible";
            label.style.opacity = "1";
            label.style.transform = "none";
            label.style.transition = "none";
          }
          probe.appendChild(clone);
          widestLink = Math.max(widestLink, Math.ceil(clone.getBoundingClientRect().width));
          clone.remove();
        }
      } finally {
        probe.remove();
      }
    }
    const navStyle = getComputedStyle(navEl);
    const navPadX =
      (parseFloat(navStyle.paddingLeft) || 0) + (parseFloat(navStyle.paddingRight) || 0);
    // 2px de folga: evita arredondamento de sub-pixel cortar o rótulo.
    const navNeeded = widestLink > 0 ? widestLink + navPadX + 2 : 150;

    // 2) Cabeçalho: respiro + logo na altura fixa de 52px (proporção natural
    //    da imagem real) + gap + botão de recolher (largura medida).
    const headStyle = getComputedStyle(head);
    const headPadX =
      (parseFloat(headStyle.paddingLeft) || 0) + (parseFloat(headStyle.paddingRight) || 0);
    const headGap = parseFloat(headStyle.gap) || 0;
    const toggle = aside.querySelector<HTMLElement>(".facil-sidebar-toggle");
    const toggleW = toggle ? toggle.getBoundingClientRect().width || 28 : 28;
    // Altura do slot da logo retangular no menu aberto — espelha o
    // `.facil-sidebar.expanded .brand-swap { height }` em styles.css.
    const img = aside.querySelector<HTMLImageElement>(".brand-logo-full");
    const LOGO_H = 64;
    let aspect = 2.9;
    if (img && img.complete && img.naturalWidth > 0 && img.naturalHeight > 0) {
      aspect = img.naturalWidth / img.naturalHeight;
    } else if (img) {
      const box = img.getBoundingClientRect();
      if (box.width > 0 && box.height > 0) aspect = box.width / box.height;
    }
    const logoW = Math.max(1, Math.round(LOGO_H * aspect));
    const headNeeded = headPadX + logoW + headGap + toggleW;

    // O maior dos dois manda (sem espaço morto à direita nem logo esmagada).
    const nextTotal = Math.ceil(Math.max(navNeeded, headNeeded));
    const nextLogo = Math.ceil(logoW);
    setExpandedWidth((prev) =>
      prev.total === nextTotal && prev.logo === nextLogo
        ? prev
        : { total: nextTotal, logo: nextLogo },
    );
  }, [sidebarCollapsed]);

  // Recalcula antes de pintar quando muda o menu, a rota, a empresa/logo ou
  // o estado recolhido/aberto (sem flash de largura errada).
  useLayoutEffect(() => {
    measureExpanded();
  }, [
    measureExpanded,
    sidebarCollapsed,
    location.pathname,
    app.branding?.logoLight,
    app.branding?.logoDark,
    app.companyName,
    user?.id,
    user?.roleCode,
  ]);

  // Recalcula quando a imagem da logo termina de carregar (naturalWidth) e
  // quando o conteúdo do <nav> muda de tamanho (fontes/menu).
  useEffect(() => {
    const aside = asideRef.current;
    if (!aside) return;
    const onLoad = () => measureExpanded();
    aside.addEventListener("load", onLoad, true);
    const navEl = aside.querySelector<HTMLElement>("nav");
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined" && navEl) {
      observer = new ResizeObserver(() => measureExpanded());
      observer.observe(navEl);
    }
    return () => {
      aside.removeEventListener("load", onLoad, true);
      observer?.disconnect();
    };
  }, [measureExpanded]);

  const closeSidebar = useCallback(() => setSidebarOpen(false), []);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const closeBell = useCallback(() => setBellOpen(false), []);
  const menuRef = useClickOutside(closeMenu, menuOpen);
  const bellRef = useClickOutside(closeBell, bellOpen);

  // Persist sidebar collapsed state
  useEffect(() => {
    localStorage.setItem("facil.sidebarCollapsed", String(sidebarCollapsed));
  }, [sidebarCollapsed]);

  // Os menus fecham e a rolagem do conteúdo volta ao topo ao trocar de rota.
  useEffect(() => {
    setSidebarOpen(false);
    setMenuOpen(false);
    setBellOpen(false);
    setNavTip(null);
    scrollRef.current?.scrollTo({ top: 0 });
  }, [location.pathname]);

  // O tooltip some ao expandir a barra.
  useEffect(() => {
    if (!sidebarCollapsed) setNavTip(null);
  }, [sidebarCollapsed]);

  if (mustChangePassword) {
    // O servidor bloqueia as ações de negócio até a troca; a interface acompanha.
    return <Navigate to="/trocar-senha" replace />;
  }

  // Assistente de primeira configuração (0.31.0): enquanto a empresa não
  // concluir (flag única `setup.completed_at`), o administrador é levado para
  // os passos; depois de concluído nunca mais redireciona.
  if (
    app.initialSetupRequired &&
    can(PERMISSIONS.SETTINGS_MANAGE) &&
    location.pathname !== "/configuracao-inicial"
  ) {
    return <Navigate to="/configuracao-inicial" replace />;
  }

  const renderNav = (items: NavItem[], startOrder = 0) => (
    <ul className="space-y-0.5 facil-sidebar-nav">
      {items
        .filter(
          (item) =>
            (!item.permission || can(item.permission)) && (!item.anyOf || canAny(item.anyOf)),
        )
        .map((item, index) => (
          <li
            key={item.to}
            className="facil-sidebar-nav-item"
            style={{ "--nav-order": startOrder + index } as CSSProperties}
          >
            <NavLink
              to={item.to}
              end={item.end}
              aria-label={item.label}
              onMouseEnter={(event) => {
                if (!sidebarCollapsed) return;
                const rect = event.currentTarget.getBoundingClientRect();
                setNavTip({ label: item.label, top: rect.top + rect.height / 2 });
              }}
              onMouseLeave={() => setNavTip(null)}
              className={({ isActive }) => {
                const moduleActive =
                  item.activePrefixes?.some((prefix) => location.pathname.startsWith(prefix)) ?? false;
                return `nav-link flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  isActive || moduleActive
                    ? "bg-brand-50 text-brand-800"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`;
              }}
            >
              <span className="nav-icon text-slate-400 flex-shrink-0">{item.icon}</span>
              <span className="nav-label truncate">{item.label}</span>
            </NavLink>
          </li>
        ))}
    </ul>
  );

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  // Fechado = 56px (CSS). Aberto = largura automática do conteúdo calculada
  // em `measureExpanded` e injetada em `--sidebar-expanded-w`/`--sidebar-logo-w`.
  const sidebarClasses = `hidden shrink-0 flex-col border-r border-slate-200 bg-surface lg:flex facil-sidebar ${sidebarCollapsed ? "collapsed" : "expanded"}`;
  // Ordem global da cascata: Configurações continua a numeração do menu
  // principal — por isso entra por último nos dois sentidos.
  const mainVisibleCount = nav.items.filter((item) => !item.permission || can(item.permission)).length;

  return (
    <div className="flex h-full overflow-hidden bg-slate-50">
      {/* Menu lateral fixo a partir de lg — colapsável */}
      <aside
        ref={asideRef}
        className={sidebarClasses}
        style={
          {
            "--sidebar-expanded-w": `${expandedWidth.total}px`,
            "--sidebar-logo-w": `${expandedWidth.logo}px`,
          } as CSSProperties
        }
      >
        <div className="facil-sidebar-head">
          <Brand collapsed={sidebarCollapsed} />
          {!sidebarCollapsed ? (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(true)}
              className="facil-sidebar-toggle rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 flex-shrink-0"
              aria-label="Colapsar menu lateral"
              aria-expanded={true}
              title="Colapsar menu lateral"
            >
              {/* Chevron nativo aponta para a direita; aberto, a seta aponta para a esquerda */}
              <ChevronIcon className="size-4 rotate-180" />
            </button>
          ) : null}
        </div>
        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          <div className="px-3 pb-1 facil-nav-header">
            <p className="nav-section-title text-[11px] font-semibold uppercase tracking-wider text-slate-400 truncate">
              {nav.title}
            </p>
          </div>
          {renderNav(nav.items)}
          {canAny(SETTINGS_ACCESS) ? (
            <div className="border-t border-slate-100 pt-3">
              {renderNav(SETTINGS_NAV, mainVisibleCount)}
            </div>
          ) : null}
        </nav>
        <footer className="border-t border-slate-100 px-3 py-3 text-xs text-slate-500 facil-sidebar-footer">
          {version ? <div className="footer-version truncate">v{version}</div> : null}
        </footer>
        {sidebarCollapsed ? (
          <button
            type="button"
            onClick={() => setSidebarCollapsed(false)}
            className="facil-sidebar-ear"
            aria-label="Expandir menu lateral"
            aria-expanded={false}
            title="Expandir menu lateral"
          >
            {/* Chevron nativo aponta para a direita (menu fechado) */}
            <ChevronIcon className="size-4" />
          </button>
        ) : null}
      </aside>

      {/* Tooltip do modo recolhido: nome do item ao passar o mouse (só desktop colapsado) */}
      {navTip && sidebarCollapsed ? (
        <div className="facil-nav-tip" style={{ top: navTip.top }} role="status">
          {navTip.label}
        </div>
      ) : null}

      {/* Gaveta no celular */}
      {sidebarOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Fechar menu"
            className="facil-fade-in absolute inset-0 bg-overlay"
            onClick={closeSidebar}
          />
          <div className="facil-drawer-in absolute inset-y-0 left-0 flex w-72 max-w-[85%] flex-col bg-surface shadow-xl">
            <div className="flex items-center justify-between gap-1 py-2.5 pl-4 pr-2">
              <Brand />
              <button
                type="button"
                onClick={closeSidebar}
                className="rounded p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Fechar menu"
              >
                <CloseIcon className="size-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
              <div>
                <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {nav.title}
                </p>
                {renderNav(nav.items)}
              </div>
              {canAny(SETTINGS_ACCESS) ? (
                <div className="border-t border-slate-100 pt-3">{renderNav(SETTINGS_NAV)}</div>
              ) : null}
            </nav>
          </div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="z-30 flex h-14 shrink-0 items-center gap-2 border-b border-slate-200 bg-surface px-3 sm:px-4">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            aria-label="Abrir menu"
          >
            <MenuIcon />
          </button>

          <div className="relative ml-auto" ref={bellRef}>
            <NotificationsBell open={bellOpen} onToggle={() => setBellOpen((value) => !value)} />
          </div>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((value) => !value)}
              className="flex items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-slate-100"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
            >
              <span className="flex size-8 items-center justify-center rounded-full bg-brand-700 text-xs font-semibold text-white">
                {initials(user?.name ?? "")}
              </span>
              <span className="hidden text-left sm:block">
                <span className="block max-w-40 truncate text-sm font-medium text-slate-800">
                  {user?.name}
                </span>
                <span className="block max-w-40 truncate text-xs text-slate-500">{user?.roleName}</span>
              </span>
            </button>
            {menuOpen ? (
              <div
                role="menu"
                className="facil-pop-in absolute right-0 mt-1 w-56 overflow-hidden rounded-xl border border-slate-200 bg-surface py-1 shadow-lg"
              >
                <div className="border-b border-slate-100 px-3 py-2">
                  <p className="truncate text-sm font-medium text-slate-800">{user?.name}</p>
                  <p className="truncate text-xs text-slate-500">{user?.email}</p>
                </div>
                <Link
                  to="/perfil"
                  onClick={closeMenu}
                  className="block px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                  role="menuitem"
                >
                  Meu perfil e senha
                </Link>
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-red-700 hover:bg-red-50"
                >
                  <LogoutIcon className="size-4" />
                  Sair
                </button>
              </div>
            ) : null}
          </div>
        </header>

        <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto">
          <main className="mx-auto w-full max-w-7xl px-3 py-5 sm:px-5">
            {/* Transição de rota (D-64) + cascata do conteúdo (D-67): a chave
                remonta o invólucro a cada pathname e re-dispara `facil-page-in`
                (200 ms) e a cascata `facil-reveal-group` (8 px, 45 ms por item).
                Troca de query no mesmo pathname não anima. */}
            <div key={location.pathname} className="facil-page-in facil-reveal-group">
              <Outlet />
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}

function Brand({ collapsed = false }: { collapsed?: boolean }) {
  const dark = useDarkSurface();
  return (
    <Link
      to="/"
      className={`flex items-center justify-start brand-link${collapsed ? " is-collapsed" : ""}`}
      aria-label="Facil - Página inicial"
      title="Facil"
    >
      <span className="brand-swap" aria-hidden="true">
        <Logo dark={dark} className="brand-logo-full" />
        <LogoMark dark={dark} className="brand-logo-mark" />
      </span>
    </Link>
  );
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "?";
  const last = parts.length > 1 ? parts[parts.length - 1]?.[0] ?? "" : "";
  return `${first}${last}`.toUpperCase();
}

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

function NotificationsBell({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  const toast = useToast();
  const navigate = useNavigate();
  const [count, setCount] = useState(0);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);

  const loadCount = useCallback(async () => {
    try {
      const result = await apiGet<{ count: number }>("/api/notifications/unread-count");
      setCount(result.count);
    } catch {
      // Sem sessão válida o contador apenas fica zerado.
    }
  }, []);

  useEffect(() => {
    void loadCount();
    const timer = window.setInterval(() => void loadCount(), 60_000);
    return () => window.clearInterval(timer);
  }, [loadCount]);

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const result = await apiGet<Paginated<NotificationItem>>("/api/notifications", { pageSize: 12 });
      setItems(result.items);
      await loadCount();
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [loadCount, toast]);

  useEffect(() => {
    if (open) void loadItems();
  }, [open, loadItems]);

  const openNotification = async (item: NotificationItem) => {
    if (!item.readAt) {
      try {
        await apiPost(`/api/notifications/${item.id}/read`, {});
        setItems((current) =>
          current.map((entry) => (entry.id === item.id ? { ...entry, readAt: new Date().toISOString() } : entry)),
        );
        setCount((value) => Math.max(0, value - 1));
      } catch (error) {
        toast.error(apiErrorMessage(error));
      }
    }
    if (item.link) navigate(item.link);
  };

  const markAll = async () => {
    try {
      await apiPost("/api/notifications/read-all", {});
      setItems((current) => current.map((entry) => ({ ...entry, readAt: entry.readAt ?? new Date().toISOString() })));
      setCount(0);
    } catch (error) {
      toast.error(apiErrorMessage(error));
    }
  };

  const remove = async (id: string, event: React.MouseEvent) => {
    event.stopPropagation();
    try {
      await apiDelete(`/api/notifications/${id}`);
      setItems((current) => current.filter((entry) => entry.id !== id));
      await loadCount();
    } catch (error) {
      toast.error(apiErrorMessage(error));
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={onToggle}
        className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100"
        aria-label={count > 0 ? `Notificações (${count} não lidas)` : "Notificações"}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <BellIcon />
        {count > 0 ? (
          <span className="absolute -right-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold leading-4 text-white">
            {count > 99 ? "99+" : count}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="menu"
          className="facil-pop-in fixed inset-x-3 top-[3.75rem] z-50 overflow-hidden rounded-xl border border-slate-200 bg-surface shadow-lg sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-1 sm:w-[22rem] sm:max-w-[calc(100vw-1.5rem)]"
        >
          <header className="flex items-center justify-between border-b border-slate-100 px-3 py-2">
            <p className="text-sm font-semibold text-slate-800">Notificações</p>
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="sm" onClick={markAll} disabled={count === 0}>
                Marcar todas
              </Button>
            </div>
          </header>
          <div className="max-h-96 overflow-y-auto">
            {loading ? (
              <div className="flex items-center gap-2 px-3 py-6 text-sm text-slate-500">
                <Spinner /> Carregando...
              </div>
            ) : items.length === 0 ? (
              <p className="px-3 py-6 text-center text-sm text-slate-500">Nada por aqui.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {items.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => void openNotification(item)}
                      className={`flex w-full items-start gap-2 px-3 py-2.5 text-left hover:bg-slate-50 ${
                        item.readAt ? "" : "bg-brand-50/50"
                      }`}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-slate-800">{item.title}</span>
                        {item.body ? (
                          <span className="mt-0.5 block truncate text-xs text-slate-500">{item.body}</span>
                        ) : null}
                        <span className="mt-1 block text-[11px] text-slate-400">
                          {formatRelative(item.createdAt)}
                        </span>
                      </span>
                      <span
                        role="button"
                        tabIndex={0}
                        onClick={(event) => void remove(item.id, event)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") void remove(item.id, event as unknown as React.MouseEvent);
                        }}
                        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                        aria-label="Remover notificação"
                      >
                        <CloseIcon className="size-3.5" />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
