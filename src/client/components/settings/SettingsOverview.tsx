/**
 * Visão geral de Configurações: cartões distribuídos em três grupos com
 * cabeçalho e subtítulo (dados/aparência da empresa; parâmetros operacionais;
 * atalhos para módulos, cadastros e relatórios). Nada foi removido em relação
 * à tela original — apenas reorganizado.
 */
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { PERMISSIONS } from "@shared/permissions";
import { useSession } from "../../lib/session";
import {
  BoxIcon,
  Card,
  CartIcon,
  ChartIcon,
  ClipboardIcon,
  EmptyState,
  GearIcon,
  HelpIcon,
  PackageIcon,
  PaletteIcon,
  PaperclipIcon,
  ShieldIcon,
  StructureIcon,
  TagsIcon,
  UsersIcon,
} from "../../lib/ui";
import {
  SETTINGS_MODULE_GROUP,
  SETTINGS_SECTION_GROUPS,
  type SettingsModuleAccess,
  type SettingsModuleIconKey,
  type SettingsSectionIconKey,
} from "./settings-groups";

/** Mesmos ícones que a tela original usava para cada seção. */
const SECTION_ICON: Record<SettingsSectionIconKey, ReactNode> = {
  palette: <PaletteIcon />,
  gear: <GearIcon />,
  box: <BoxIcon />,
  clipboard: <ClipboardIcon />,
  cart: <CartIcon />,
  help: <HelpIcon />,
  paperclip: <PaperclipIcon />,
  tags: <TagsIcon />,
};

const MODULE_ICON: Record<SettingsModuleIconKey, ReactNode> = {
  catalog: <PackageIcon />,
  structure: <StructureIcon />,
  users: <UsersIcon />,
  control: <ShieldIcon />,
  reports: <ChartIcon />,
  audit: <ClipboardIcon />,
  documents: <PaperclipIcon />,
};

function allowed(access: SettingsModuleAccess, can: (code: string) => boolean, canAny: (codes: readonly string[]) => boolean): boolean {
  return access.type === "permission" ? can(access.code) : canAny(access.codes);
}

function SectionCard({
  to,
  icon,
  label,
  description,
  shortcut = false,
}: {
  to: string;
  icon: ReactNode;
  label: string;
  description: string;
  shortcut?: boolean;
}) {
  return (
    <Link
      to={to}
      className="flex items-start gap-3 rounded-xl border border-slate-200 bg-surface p-4 transition hover:border-brand-300 hover:shadow-sm"
    >
      <span className="mt-0.5 text-slate-400">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="block text-sm font-semibold text-slate-800">{label}</span>
          {shortcut ? (
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-slate-500">
              abre tela
            </span>
          ) : null}
        </span>
        <span className="mt-0.5 block text-xs text-slate-500">{description}</span>
      </span>
    </Link>
  );
}

function GroupHeading({ title, subtitle, id }: { title: string; subtitle: string; id: string }) {
  return (
    <div className="mb-3">
      <h2 id={id} className="text-sm font-semibold uppercase tracking-wide text-slate-600">
        {title}
      </h2>
      <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
    </div>
  );
}

export function SettingsOverview() {
  const { can, canAny } = useSession();
  const canViewSettings = can(PERMISSIONS.SETTINGS_VIEW);
  const visibleModuleLinks = SETTINGS_MODULE_GROUP.links.filter((entry) =>
    allowed(entry.access, can, canAny),
  );
  const canAnyAdmin = visibleModuleLinks.length > 0;

  return (
    <div className="space-y-7">
      {canViewSettings ? (
        <>
          {SETTINGS_SECTION_GROUPS.map((group) => (
            <section key={group.id} aria-labelledby={`grupo-config-${group.id}`}>
              <GroupHeading title={group.label} subtitle={group.subtitle} id={`grupo-config-${group.id}`} />
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {group.sections.map((entry) => (
                  <SectionCard
                    key={entry.id}
                    to={`/configuracoes/${entry.id}`}
                    icon={SECTION_ICON[entry.icon]}
                    label={entry.label}
                    description={entry.description}
                  />
                ))}
              </div>
            </section>
          ))}
        </>
      ) : null}

      {canAnyAdmin ? (
        <section
          aria-labelledby="grupo-config-modulos"
          className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
        >
          <GroupHeading
            title={SETTINGS_MODULE_GROUP.label}
            subtitle={SETTINGS_MODULE_GROUP.subtitle}
            id="grupo-config-modulos"
          />
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {visibleModuleLinks.map((entry) => (
              <SectionCard
                key={entry.to}
                to={entry.to}
                icon={MODULE_ICON[entry.icon]}
                label={entry.label}
                description={entry.description}
                shortcut
              />
            ))}
          </div>
        </section>
      ) : null}

      {!canViewSettings && !canAnyAdmin ? (
        <Card>
          <EmptyState
            title="Acesso restrito"
            description="Sua função não inclui configurações do sistema. Se precisar de acesso, solicite ao administrador uma alteração de perfil."
          />
        </Card>
      ) : null}
    </div>
  );
}
