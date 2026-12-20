import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { Link } from "react-router-dom";
import { useEscape } from "./hooks";

/**
 * Componentes de interface compartilhados.
 *
 * Todos os módulos usam estes blocos para manter a mesma linguagem visual:
 * mesma altura de campo, mesmo anel de foco, mesmos estados de carregamento e
 * erro. Nenhum componente aqui decide autorização.
 */

/* -------------------------------------------------------------------------- */
/* Tons                                                                       */
/* -------------------------------------------------------------------------- */

export type Tone = "slate" | "brand" | "blue" | "amber" | "red" | "violet" | "green";

const TONE_BADGE: Record<Tone, string> = {
  slate: "bg-slate-100 text-slate-700 ring-slate-200",
  brand: "bg-brand-50 text-brand-700 ring-brand-200",
  blue: "bg-blue-50 text-blue-700 ring-blue-200",
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  red: "bg-red-50 text-red-700 ring-red-200",
  violet: "bg-violet-50 text-violet-700 ring-violet-200",
  green: "bg-emerald-50 text-emerald-700 ring-emerald-200",
};

const TONE_ALERT: Record<Tone, string> = {
  slate: "border-slate-200 bg-slate-50 text-slate-700",
  brand: "border-brand-200 bg-brand-50 text-brand-800",
  blue: "border-blue-200 bg-blue-50 text-blue-800",
  amber: "border-amber-200 bg-amber-50 text-amber-900",
  red: "border-red-200 bg-red-50 text-red-800",
  violet: "border-violet-200 bg-violet-50 text-violet-800",
  green: "border-emerald-200 bg-emerald-50 text-emerald-800",
};

const TONE_DOT: Record<Tone, string> = {
  slate: "bg-slate-400",
  brand: "bg-brand-500",
  blue: "bg-blue-500",
  amber: "bg-amber-500",
  red: "bg-red-500",
  violet: "bg-violet-500",
  green: "bg-emerald-500",
};

export function Badge({
  tone = "slate",
  size = "md",
  children,
  className = "",
}: {
  tone?: Tone;
  size?: "sm" | "md";
  children: ReactNode;
  className?: string;
}) {
  const sizeClasses = {
    sm: "px-2 py-0.5 text-[10px] leading-3",
    md: "px-2.5 py-1 text-xs leading-4",
  };
  return (
    <span
      className={`inline-flex w-fit shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-full ${sizeClasses[size]} font-medium ring-1 ring-inset ${TONE_BADGE[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function Dot({ tone = "slate" }: { tone?: Tone }) {
  return <span className={`inline-block size-1.5 rounded-full ${TONE_DOT[tone]}`} aria-hidden />;
}

export function Alert({
  tone = "red",
  title,
  children,
  onDismiss,
}: {
  tone?: Tone;
  title?: string;
  children: ReactNode;
  onDismiss?: () => void;
}) {
  return (
    <div role={tone === "red" ? "alert" : "status"} className={`rounded-lg border p-3 text-sm ${TONE_ALERT[tone]}`}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          {title ? <p className="font-semibold">{title}</p> : null}
          <div className={title ? "mt-0.5" : ""}>{children}</div>
        </div>
        {onDismiss ? (
          <button
            type="button"
            onClick={onDismiss}
            className="shrink-0 rounded p-0.5 text-current opacity-60 hover:opacity-100"
            aria-label="Fechar aviso"
          >
            <CloseIcon className="size-4" />
          </button>
        ) : null}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Botões                                                                     */
/* -------------------------------------------------------------------------- */

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "subtle";

const BUTTON_VARIANT: Record<ButtonVariant, string> = {
  primary:
    "bg-brand-700 text-white hover:bg-brand-800 focus-visible:outline-brand-700 disabled:bg-brand-700/60",
  secondary:
    "bg-surface text-slate-800 ring-1 ring-inset ring-slate-300 hover:bg-slate-50 focus-visible:outline-slate-400",
  ghost: "bg-transparent text-slate-700 hover:bg-slate-100 focus-visible:outline-slate-400",
  subtle: "bg-slate-100 text-slate-800 hover:bg-slate-200 focus-visible:outline-slate-400",
  danger: "bg-red-600 text-white hover:bg-red-700 focus-visible:outline-red-600 disabled:bg-red-600/60",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: "sm" | "md";
  loading?: boolean;
  icon?: ReactNode;
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  icon,
  className = "",
  children,
  disabled,
  type = "button",
  ...rest
}: ButtonProps) {
  const sizing = size === "sm" ? "h-8 px-2.5 text-xs" : "h-9 px-3.5 text-sm";
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-colors duration-150 ease-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${sizing} ${BUTTON_VARIANT[variant]} ${className}`}
      {...rest}
    >
      {loading ? <Spinner className="size-3.5" /> : icon}
      {children}
    </button>
  );
}

export function Spinner({ className = "size-4" }: { className?: string }) {
  return (
    <svg className={`animate-spin ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.25" strokeWidth="4" />
      <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/* Menu de ações complementares (⋮)                                           */
/* -------------------------------------------------------------------------- */

export interface OverflowMenuItem {
  label: string;
  onClick: () => void;
  /** Item destrutivo (ex.: cancelar) — aparece em vermelho, separado. */
  danger?: boolean;
}

/**
 * Botão de três pontos + menu suspenso das ações complementares de uma tela
 * de detalhe. Fecha ao clicar fora, ao apertar Esc e ao escolher um item.
 * Sem itens, não renderiza nada (a barra fica vazia, nunca com botão morto).
 */
export function OverflowMenu({
  items,
  label = "Mais ações",
}: {
  items: OverflowMenuItem[];
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, [open ]);

  useEscape(() => setOpen(false), open);

  if (items.length === 0) return null;

  return (
    <div className="relative" ref={ref}>
      <Button
        variant="secondary"
        className="!px-2.5"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        title={label}
        onClick={() => setOpen((value) => !value)}
      >
        <DotsIcon />
      </Button>
      {open ? (
        <div
          role="menu"
          aria-label={label}
          className="facil-pop-in absolute right-0 z-40 mt-1 min-w-44 overflow-hidden rounded-xl border border-slate-200 bg-surface py-1 shadow-lg"
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              className={`block w-full px-3 py-2 text-left text-sm transition-colors ${
                item.danger
                  ? "text-red-700 hover:bg-red-50"
                  : "text-slate-700 hover:bg-slate-50"
              }`}
              onClick={() => {
                setOpen(false);
                item.onClick();
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Campos de formulário                                                       */
/* -------------------------------------------------------------------------- */

const FIELD_BASE =
  "block w-full rounded-lg border-0 bg-surface px-3 py-2 text-sm text-slate-900 ring-1 ring-inset ring-slate-300 placeholder:text-slate-400 focus:ring-2 focus:ring-inset focus:ring-brand-600 disabled:bg-slate-50 disabled:text-slate-500";

export function Field({
  label,
  hint,
  error,
  required,
  htmlFor,
  children,
  className = "",
  style,
}: {
  label: string;
  hint?: ReactNode;
  error?: string | null;
  required?: boolean;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div className={className} style={style}>
      <label htmlFor={htmlFor} className="mb-1 block text-sm font-medium text-slate-700">
        {label}
        {required ? <span className="ml-0.5 text-red-600">*</span> : null}
      </label>
      {children}
      {error ? (
        <p className="mt-1 text-xs font-medium text-red-600">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
}

export function Input({ className = "", invalid, ...rest }: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return (
    <input
      className={`${FIELD_BASE} ${invalid ? "ring-red-400 focus:ring-red-600" : ""} ${className}`}
      {...rest}
    />
  );
}

export function Select({
  className = "",
  invalid,
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }) {
  return (
    <select className={`${FIELD_BASE} ${invalid ? "ring-red-400" : ""} ${className}`} {...rest}>
      {children}
    </select>
  );
}

export function Textarea({
  className = "",
  invalid,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }) {
  return (
    <textarea
      className={`${FIELD_BASE} ${invalid ? "ring-red-400 focus:ring-red-600" : ""} ${className}`}
      {...rest}
    />
  );
}

export function Checkbox({
  label,
  checked,
  onChange,
  disabled,
  hint,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  hint?: string;
}) {
  return (
    <label className={`flex items-start gap-2 text-sm ${disabled ? "opacity-60" : "cursor-pointer"}`}>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 size-4 rounded border-slate-300 text-brand-700 focus:ring-brand-600"
      />
      <span>
        <span className="font-medium text-slate-800">{label}</span>
        {hint ? <span className="block text-xs text-slate-500">{hint}</span> : null}
      </span>
    </label>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder = "Buscar...",
  className = "",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={`relative ${className}`}>
      <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className={`${FIELD_BASE} pl-8`}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Estrutura de página                                                        */
/* -------------------------------------------------------------------------- */

export function PageHeader({
  title,
  description,
  actions,
  backTo,
  backLabel = "Voltar",
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  backTo?: string;
  backLabel?: string;
}) {
  return (
    <header className="mb-5">
      {/* Voltar em linha própria, discreto acima do título (0.20.3): fora da
          frente do título/descrição, sem empurrar o cabeçalho. */}
      {backTo ? (
        <div className="-ml-2 mb-1">
          <BackButton to={backTo} label={backLabel} />
        </div>
      ) : null}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">{title}</h1>
          {description ? <div className="mt-1 text-sm text-slate-600">{description}</div> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </header>
  );
}

/**
 * Botão "Voltar" reutilizável — discreto.
 * - Se `to` for fornecido, usa `<Link>` (navegação SPA).
 * - Senão, usa `history.back()` com fallback para "/".
 * Acessível: ícone + label, aria-label, foco visível.
 */
export function BackButton({
  to,
  label = "Voltar",
}: {
  to?: string;
  label?: string;
}) {
  const handleClick = (event: React.MouseEvent<HTMLAnchorElement | HTMLButtonElement>) => {
    if (!to) {
      event.preventDefault();
      if (window.history.length > 1) {
        window.history.back();
      } else {
        window.location.href = "/";
      }
    }
  };

  if (to) {
    return (
      <Link
        to={to}
        onClick={handleClick}
        className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm font-medium text-slate-500 hover:text-slate-700 hover:bg-slate-100/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 transition-colors"
        aria-label={label}
      >
        <ArrowLeftIcon className="size-3.5" />
        {label}
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm font-medium text-slate-500 hover:text-slate-700 hover:bg-slate-100/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 transition-colors"
      aria-label={label}
    >
      <ArrowLeftIcon className="size-3.5" />
      {label}
    </button>
  );
}

export function Card({
  title,
  description,
  actions,
  children,
  padded = true,
  className = "",
}: {
  title?: string;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  padded?: boolean;
  className?: string;
}) {
  return (
    <section className={`rounded-xl border border-slate-200 bg-surface shadow-sm ${className}`}>
      {title || actions ? (
        <header className="flex flex-col gap-2 border-b border-slate-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            {title ? <h2 className="text-sm font-semibold text-slate-900">{title}</h2> : null}
            {description ? <p className="mt-0.5 text-xs text-slate-500">{description}</p> : null}
          </div>
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </header>
      ) : null}
      <div className={padded ? "p-4" : ""}>{children}</div>
    </section>
  );
}

export function Stat({
  label,
  value,
  hint,
  tone = "slate",
  alert = false,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: Tone;
  alert?: boolean;
}) {
  return (
    <div
      className={`rounded-xl border p-4 shadow-sm ${
        alert ? "border-amber-200 bg-amber-50" : "border-slate-200 bg-surface"
      }`}
    >
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{value}</p>
      {hint ? (
        <p className={`mt-1 flex items-center gap-1.5 text-xs ${alert ? "text-amber-900" : "text-slate-500"}`}>
          <Dot tone={tone} />
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50/60 px-6 py-10 text-center">
      <p className="text-sm font-semibold text-slate-700">{title}</p>
      {description ? <p className="max-w-md text-sm text-slate-500">{description}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function LoadingBlock({ label = "Carregando..." }: { label?: string }) {
  return (
    <div
      className="rounded-xl border border-slate-200 bg-surface p-4"
      role="status"
      aria-label={label}
    >
      <div className="space-y-2" aria-hidden>
        <div className="facil-skeleton h-4" style={{ width: "45%" }} />
        <div className="facil-skeleton h-4" />
        <div className="facil-skeleton h-4" style={{ width: "70%" }} />
      </div>
      <p className="mt-2 text-xs text-slate-500">{label}</p>
    </div>
  );
}

/**
 * Skeleton de carregamento (kit loading pack, adaptado): espelha a estrutura
 * do conteúdo final em vez do bloco genérico com spinner. `lines` = barras.
 */
export function Skeleton({ lines = 4, className = "" }: { lines?: number; className?: string }) {
  return (
    <div
      className={`rounded-xl border border-slate-200 bg-surface p-4 ${className}`}
      role="status"
      aria-label="Carregando conteúdo"
    >
      <div className="space-y-2">
        {Array.from({ length: lines }).map((_, i) => (
          <div
            key={i}
            className="facil-skeleton h-4"
            style={i === lines - 1 ? { width: "60%" } : undefined}
          />
        ))}
      </div>
    </div>
  );
}

/**
 * Barra de progresso de envio (0–100). Usada nos uploads de anexos e fotos;
 * o valor vem do `apiUploadProgress`. Acessível via `role="progressbar"`.
 */
export function ProgressBar({ value, label }: { value: number; label?: string }) {
  const percent = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className="space-y-1">
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-label={label ?? `Enviando: ${percent}%`}
        className="h-2 overflow-hidden rounded-full bg-slate-200"
      >
        <div
          className="h-full rounded-full bg-brand-600 transition-[width]"
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="text-xs tabular-nums text-slate-500">
        {label ?? "Enviando"} · {percent}%
      </p>
    </div>
  );
}

export function ErrorBlock({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Alert tone="red" title="Não foi possível carregar">
      <div className="flex flex-col gap-2">
        <span>{message}</span>
        {onRetry ? (
          <div>
            <Button variant="secondary" size="sm" onClick={onRetry}>
              Tentar de novo
            </Button>
          </div>
        ) : null}
      </div>
    </Alert>
  );
}

/* -------------------------------------------------------------------------- */
/* Tabela                                                                     */
/* -------------------------------------------------------------------------- */

export interface Column<T> {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  align?: "left" | "right" | "center";
  className?: string;
  /** Colunas secundarias somem no celular para não espremer a tabela. */
  hideOnMobile?: boolean;
}

export function Table<T>({
  columns,
  rows,
  keyOf,
  empty,
  onRowClick,
  dense = false,
}: {
  columns: Column<T>[];
  rows: T[];
  keyOf: (row: T) => string;
  empty: ReactNode;
  onRowClick?: (row: T) => void;
  dense?: boolean;
}) {
  if (rows.length === 0) return <>{empty}</>;

  return (
    <div className="table-scroll">
      <table className={`w-full min-w-full border-collapse ${dense ? "text-xs" : "text-sm"}`}>
        <thead>
          <tr className="border-b border-slate-200 text-left">
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={`whitespace-nowrap ${dense ? "px-2 py-1.5" : "px-3 py-2"} text-xs font-semibold uppercase tracking-wide text-slate-500 ${
                  column.align === "right" ? "text-right" : column.align === "center" ? "text-center" : ""
                } ${column.hideOnMobile ? "hidden md:table-cell" : ""} ${column.className ?? ""}`}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row) => (
            <tr
              key={keyOf(row)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={onRowClick ? "cursor-pointer transition-colors duration-150 hover:bg-slate-50" : "transition-colors duration-150 hover:bg-slate-50/60"}
            >
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={`${dense ? "px-2 py-2" : "px-3 py-2.5"} align-middle text-slate-700 ${
                    column.align === "right" ? "text-right tabular-nums" : column.align === "center" ? "text-center" : ""
                  } ${column.hideOnMobile ? "hidden md:table-cell" : ""} ${column.className ?? ""}`}
                >
                  {column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Pagination({
  page,
  pageSize,
  total,
  onPage,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total === 0) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <nav className="flex flex-col gap-2 border-t border-slate-100 px-1 pt-3 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between">
      <span className="tabular-nums">
        {from}-{to} de {total}
      </span>
      <div className="flex items-center gap-1.5">
        <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Anterior
        </Button>
        <span className="px-1 text-xs text-slate-500">
          {page}/{pages}
        </span>
        <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          Próxima
        </Button>
      </div>
    </nav>
  );
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (value: T) => void;
}) {
  // O contêiner rola na horizontal quando há muitas abas; o pb-px absorve o
  // deslocamento de -1px dos botões e evita a barra de rolagem vertical fantasma.
  return (
    <div className="mb-4 flex gap-1 overflow-x-auto border-b border-slate-200 pb-px" role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.value}
          type="button"
          role="tab"
          aria-selected={value === tab.value}
          onClick={() => onChange(tab.value)}
          className={`-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium transition-colors duration-150 ${
            value === tab.value
              ? "border-brand-700 text-brand-800"
              : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700"
          }`}
        >
          {tab.label}
          {tab.count !== undefined ? (
            <span className="ml-1.5 rounded-full bg-slate-100 px-1.5 py-0.5 text-xs tabular-nums text-slate-600">
              {tab.count}
            </span>
          ) : null}
        </button>
      ))}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Dialogo                                                                    */
/* -------------------------------------------------------------------------- */

export function Dialog({
  open,
  title,
  description,
  onClose,
  children,
  footer,
  wide = false,
}: {
  open: boolean;
  title: string;
  description?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  useEscape(onClose, open);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4">
      <button
        type="button"
        aria-label="Fechar"
        onClick={onClose}
        className="facil-fade-in absolute inset-0 bg-overlay backdrop-blur-[1px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`facil-dialog-in relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl bg-surface shadow-xl sm:rounded-2xl ${
          wide ? "sm:max-w-3xl" : "sm:max-w-lg"
        }`}
      >
        <header className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900">{title}</h2>
            {description ? <p className="mt-0.5 text-sm text-slate-500">{description}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Fechar"
          >
            <CloseIcon className="size-4" />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">{children}</div>
        {footer ? (
          <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-slate-50 px-4 py-3">
            {footer}
          </footer>
        ) : null}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Avisos (toasts)                                                            */
/* -------------------------------------------------------------------------- */

interface Toast {
  id: number;
  tone: Tone;
  message: string;
  closing: boolean;
}

interface ToastValue {
  push: (message: string, tone?: Tone) => void;
  success: (message: string) => void;
  error: (message: string) => void;
}

const ToastContext = createContext<ToastValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const counter = useRef(0);

  const push = useCallback((message: string, tone: Tone = "slate") => {
    const id = (counter.current += 1);
    setToasts((current) => [...current, { id, tone, message, closing: false }]);
    window.setTimeout(() => {
      // Marca a saída (120 ms) antes de remover: o aviso não "pisca" para fora.
      setToasts((current) =>
        current.map((toast) => (toast.id === id ? { ...toast, closing: true } : toast)),
      );
      window.setTimeout(() => {
        setToasts((current) => current.filter((toast) => toast.id !== id));
      }, 140);
    }, 4500);
  }, []);

  const value = useMemo<ToastValue>(
    () => ({
      push,
      success: (message: string) => push(message, "green"),
      error: (message: string) => push(message, "red"),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex flex-col items-center gap-2 p-4 sm:items-end">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={`${toast.closing ? "facil-toast-out" : "facil-toast-in"} pointer-events-auto w-full max-w-sm rounded-lg border px-3 py-2 text-sm shadow-lg ${TONE_ALERT[toast.tone]}`}
          >
            {toast.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastValue {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast precisa estar dentro de <ToastProvider>.");
  return context;
}

/* -------------------------------------------------------------------------- */
/* Ícones: kit corporate + Lucide oficial (ISC); customs onde nao ha equivalente */
/* -------------------------------------------------------------------------- */

function icon(path: ReactNode, className = "size-5") {
  return (
    <svg
      className={`theme-icon ${className}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {path}
    </svg>
  );
}

export const CloseIcon = ({ className }: { className?: string }) =>
  icon(
    <>
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </>,
    className,
  );

export const SearchIcon = ({ className }: { className?: string }) =>
  icon(
    <>
      <path d="m21 21-4.34-4.34" />
      <circle cx="11" cy="11" r="8" />
    </>,
    className,
  );

export const HelpIcon = ({ className = "size-5" }: { className?: string }) =>
  icon(
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M9 9.5a3 2.5 0 016 0c0 2-2 2-3 3.5" />
      <path d="M12 17h.01" />
    </>,
    className,
  );

export const PackageIcon = ({ className = "size-5" }: { className?: string }) =>
  icon(
    <>
      <path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z" />
      <path d="M12 22V12" />
      <polyline points="3.29 7 12 12 20.71 7" />
      <path d="m7.5 4.27 9 5.15" />
    </>,
    className,
  );

export const StructureIcon = ({ className = "size-5" }: { className?: string }) =>
  icon(
    <>
      <rect x="16" y="16" width="6" height="6" rx="1" />
      <rect x="2" y="16" width="6" height="6" rx="1" />
      <rect x="9" y="2" width="6" height="6" rx="1" />
      <path d="M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3" />
      <path d="M12 12V8" />
    </>,
    className,
  );

export const TagsIcon = ({ className = "size-5" }: { className?: string }) =>
  icon(
    <>
      <path d="M13.172 2a2 2 0 0 1 1.414.586l6.71 6.71a2.4 2.4 0 0 1 0 3.408l-4.592 4.592a2.4 2.4 0 0 1-3.408 0l-6.71-6.71A2 2 0 0 1 6 9.172V3a1 1 0 0 1 1-1z" />
      <path d="M2 7v6.172a2 2 0 0 0 .586 1.414l6.71 6.71a2.4 2.4 0 0 0 3.191.193" />
      <circle cx="10.5" cy="6.5" r=".5" fill="currentColor" />
    </>,
    className,
  );

export const HomeIcon = ({ className = "size-5" }: { className?: string }) =>
  icon(
    <>
      <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
      <path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    </>,
    className,
  );


export const BoxIcon = ({ className = "size-5" }: { className?: string }) =>
  icon(
    <>
      <path d="M18 21V10a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1v11" />
      <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 1.132-1.803l7.95-3.974a2 2 0 0 1 1.837 0l7.948 3.974A2 2 0 0 1 22 8z" />
      <path d="M6 13h12" />
      <path d="M6 17h12" />
    </>,
    className,
  );

export const TagIcon = ({ className = "size-5" }: { className?: string }) =>
  icon(
    <>
      <path d="M10 18v-7" />
      <path d="M11.119 2.205a2 2 0 0 1 1.762 0l7.84 3.846A.5.5 0 0 1 20.5 7h-17a.5.5 0 0 1-.22-.949z" />
      <path d="M14 18v-7" />
      <path d="M18 18v-7" />
      <path d="M3 22h18" />
      <path d="M6 18v-7" />
    </>,
    className,
  );

export const ArrowIcon = ({ className = "size-5" }: { className?: string }) =>
  icon(
    <>
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </>,
    className,
  );

export const ArrowLeftIcon = ({ className = "size-4" }: { className?: string }) =>
  icon(
    <>
      <path d="m12 19-7-7 7-7" />
      <path d="M19 12H5" />
    </>,
    className,
  );

export const ChevronIcon = ({ className = "size-4" }: { className?: string }) =>
  icon(<path d="m9 6 6 6-6 6" />, className);

export const DotsIcon = ({ className = "size-4" }: { className?: string }) =>
  icon(
    <>
      <circle cx="12" cy="5" r="1" />
      <circle cx="12" cy="12" r="1" />
      <circle cx="12" cy="19" r="1" />
    </>,
    className,
  );

export const ClipboardIcon = ({ className = "size-5" }: { className?: string }) =>
  icon(
    <>
      <path d="M12 22V12" />
      <path d="M16 17h6" />
      <path d="M21 13V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.729l7 4a2 2 0 0 0 2 .001l1.675-.955" />
      <path d="M3.29 7 12 12l8.71-5" />
      <path d="m7.5 4.27 8.997 5.148" />
    </>,
    className,
  );

export const TicketIcon = ({ className = "size-5" }: { className?: string }) =>
  icon(
    <>
      <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
      <path d="M13 5v2" />
      <path d="M13 17v2" />
      <path d="M13 11v2" />
    </>,
    className,
  );

export const WrenchIcon = ({ className = "size-5" }: { className?: string }) =>
  icon(
    <>
      <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.106-3.105c.32-.322.863-.22.983.218a6 6 0 0 1-8.259 7.057l-7.91 7.91a1 1 0 0 1-2.999-3l7.91-7.91a6 6 0 0 1 7.057-8.259c.438.12.54.662.219.984z" />
    </>,
    className,
  );

export const CartIcon = ({ className = "size-5" }: { className?: string }) =>
  icon(
    <>
      <path d="m2.05 2.05 1.099-.028a1 1 0 0 1 1.008.815l2.69 14.347A1 1 0 0 0 7.83 18H18" />
      <path d="M4.563 5h16.435a1 1 0 0 1 .981 1.204l-1.026 6.226A2 2 0 0 1 18.962 14H6.25" />
      <circle cx="18" cy="20" r="2" />
      <circle cx="8" cy="20" r="2" />
    </>,
    className,
  );

export const ChartIcon = ({ className = "size-5" }: { className?: string }) =>
  icon(
    <>
      <path d="M3 3v16a2 2 0 0 0 2 2h16" />
      <path d="M18 17V9" />
      <path d="M13 17V5" />
      <path d="M8 17v-3" />
    </>,
    className,
  );

export const UsersIcon = ({ className = "size-5" }: { className?: string }) =>
  icon(
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <path d="M16 3.128a4 4 0 0 1 0 7.744" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <circle cx="9" cy="7" r="4" />
    </>,
    className,
  );

export const ShieldIcon = ({ className = "size-5" }: { className?: string }) =>
  icon(
    <>
      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
      <path d="m9 12 2 2 4-4" />
    </>,
    className,
  );

export const GearIcon = ({ className = "size-5" }: { className?: string }) =>
  icon(
    <>
      <path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915" />
      <circle cx="12" cy="12" r="3" />
    </>,
    className,
  );

export const BellIcon = ({ className }: { className?: string }) =>
  icon(
    <>
      <path d="M10.268 21a2 2 0 0 0 3.464 0" />
      <path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" />
    </>,
    className,
  );

export const BoxesIcon = ({ className = "size-5" }: { className?: string }) =>
  icon(
    <>
      <path d="M3 5h.01" />
      <path d="M3 12h.01" />
      <path d="M3 19h.01" />
      <path d="M8 5h13" />
      <path d="M8 12h13" />
      <path d="M8 19h13" />
    </>,
    className,
  );

export const RefreshIcon = ({ className }: { className?: string }) =>
  icon(
    <>
      <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
      <path d="M21 3v5h-5" />
      <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
      <path d="M8 16H3v5" />
    </>,
    className,
  );

export const MenuIcon = ({ className = "size-5" }: { className?: string }) =>
  icon(
    <>
      <path d="M4 5h16" />
      <path d="M4 12h16" />
      <path d="M4 19h16" />
    </>,
    className,
  );

export const LogoutIcon = ({ className = "size-5" }: { className?: string }) =>
  icon(
    <>
      <path d="m16 17 5-5-5-5" />
      <path d="M21 12H9" />
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    </>,
    className,
  );

export const PlusIcon = ({ className = "size-4" }: { className?: string }) =>
  icon(
    <>
      <path d="M5 12h14" />
      <path d="M12 5v14" />
    </>,
    className,
  );

export const DownloadIcon = ({ className = "size-4" }: { className?: string }) =>
  icon(
    <>
      <path d="M12 15V3" />
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <path d="m7 10 5 5 5-5" />
    </>,
    className,
  );

export const CheckIcon = ({ className = "size-4" }: { className?: string }) =>
  icon(<path d="M20 6 9 17l-5-5" />, className);

export const PaletteIcon = ({ className = "size-5" }: { className?: string }) =>
  icon(
    <>
      <path d="M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z" />
      <circle cx="13.5" cy="6.5" r=".5" fill="currentColor" />
      <circle cx="17.5" cy="10.5" r=".5" fill="currentColor" />
      <circle cx="6.5" cy="12.5" r=".5" fill="currentColor" />
      <circle cx="8.5" cy="7.5" r=".5" fill="currentColor" />
    </>,
    className,
  );

export const PaperclipIcon = ({ className = "size-5" }: { className?: string }) =>
  icon(
    <path d="m16 6-8.414 8.586a2 2 0 0 0 2.829 2.829l8.414-8.586a4 4 0 1 0-5.657-5.657l-8.379 8.551a6 6 0 1 0 8.485 8.485l8.379-8.551" />,
    className,
  );

export const ChatIcon = ({ className = "size-5" }: { className?: string }) =>
  icon(
    <path d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z" />,
    className,
  );

export const SendIcon = ({ className = "size-4" }: { className?: string }) =>
  icon(
    <>
      <path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z" />
      <path d="m21.854 2.147-10.94 10.939" />
    </>,
    className,
  );
