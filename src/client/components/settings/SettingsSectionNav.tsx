/**
 * Navegação interna de Configurações: chips de todas as 8 seções, agrupados
 * por micro-rótulo (Empresa / Parâmetros). Sempre flex-wrap — nenhuma seção
 * escondida em qualquer largura.
 */
import { Link } from "react-router-dom";
import { SETTINGS_SECTION_GROUPS, type SettingsSectionId } from "./settings-groups";

export function SettingsSectionNav({ current }: { current: SettingsSectionId }) {
  return (
    <nav
      aria-label="Seções de configurações"
      className="mb-5 flex flex-wrap items-start gap-x-5 gap-y-3 rounded-xl border border-slate-200 bg-surface px-4 py-3"
    >
      {SETTINGS_SECTION_GROUPS.map((group) => (
        <div key={group.id} className="min-w-0">
          <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            {group.shortLabel}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {group.sections.map((entry) => {
              const active = entry.id === current;
              return (
                <Link
                  key={entry.id}
                  to={`/configuracoes/${entry.id}`}
                  aria-current={active ? "page" : undefined}
                  className={
                    active
                      ? "rounded-full border border-brand-600 bg-brand-600 px-3 py-1 text-xs font-semibold text-white"
                      : "rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 transition hover:border-brand-300 hover:text-slate-900"
                  }
                >
                  {entry.label}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}
