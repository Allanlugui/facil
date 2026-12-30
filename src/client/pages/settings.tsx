import { useMemo, useState, type ReactNode } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { PERMISSIONS } from "@shared/permissions";
import { apiErrorMessage, apiGet, apiPatch, fieldErrors } from "../lib/api";
import { formatDateTime } from "../lib/format";
import { useAsync } from "../lib/hooks";
import { useSession } from "../lib/session";
import { BrandingSection } from "./settings-branding";
import {
  Alert,
  Button,
  Card,
  Checkbox,
  EmptyState,
  ErrorBlock,
  GearIcon,
  Input,
  LoadingBlock,
  PaletteIcon,
  PageHeader,
  Select,
  UsersIcon,
  useToast,
} from "../lib/ui";

/* -------------------------------------------------------------------------- */
/* Tipos                                                                      */
/* -------------------------------------------------------------------------- */

interface SettingDefinition {
  key: string;
  description: string;
  type: "string" | "boolean" | "enum" | "integer";
  options?: string[];
  min?: number;
  max?: number;
  secret?: boolean;
  section: string;
}

interface SettingItem {
  key: string;
  value: string;
  /** Credencial configurada: o valor em si nunca vem da API. */
  hasValue?: boolean;
  secret?: boolean;
  description: string | null;
  definition: SettingDefinition | null;
  updatedAt: string;
  updatedBy: string | null;
}

/* -------------------------------------------------------------------------- */
/* Mapa das seções                                                            */
/*                                                                            */
/* Desde a 0.31.0 (decisão do titular) Configurações mostra somente: Geral,   */
/* Identidade Visual e o link para Usuários. As demais áreas administrativas  */
/* continuam nas próprias URLs (não são rotas removidas).                     */
/* -------------------------------------------------------------------------- */

const SETTINGS_SECTIONS = [
  {
    id: "geral",
    label: "Geral",
    description: "Nome exibido, dados institucionais e fuso horário",
    icon: <GearIcon />,
  },
  {
    id: "identidade",
    label: "Identidade Visual",
    description: "Nome da marca, cor principal, logos, fundo do login e capa",
    icon: <PaletteIcon />,
  },
] as const;

const ADMIN_LINKS = [
  {
    to: "/usuarios",
    label: "Usuários",
    description: "Contas, perfis, permissões e escopos por local",
    permission: PERMISSIONS.USERS_VIEW,
    icon: <UsersIcon />,
  },
] as const;

/* -------------------------------------------------------------------------- */
/* Página                                                                     */
/* -------------------------------------------------------------------------- */

export function SettingsPage() {
  const { section } = useParams();
  const { can } = useSession();

  const canViewSettings = can(PERMISSIONS.SETTINGS_VIEW);
  const settingsSection = SETTINGS_SECTIONS.find((entry) => entry.id === section);

  let body: ReactNode;
  if (!section) {
    body = <OverviewSection />;
  } else if (section === "administracao") {
    body = <Navigate to="/configuracoes" replace />;
  } else if (!settingsSection) {
    body = (
      <Card>
        <EmptyState
          title="Seção não encontrada"
          description="O endereço não corresponde a nenhuma seção de configurações."
          action={
            <Link to="/configuracoes" className="text-sm font-medium text-brand-700 hover:underline">
              Voltar para a visão geral
            </Link>
          }
        />
      </Card>
    );
  } else if (!canViewSettings) {
    body = <RestrictedCard />;
  } else if (settingsSection.id === "identidade") {
    body = (
      <div>
        <PageHeader
          title={settingsSection.label}
          description={settingsSection.description}
          backTo="/configuracoes"
          backLabel="Voltar às configurações"
        />
        <BrandingSection />
      </div>
    );
  } else {
    body = (
      <div>
        <PageHeader
          title={settingsSection.label}
          description={settingsSection.description}
          backTo="/configuracoes"
          backLabel="Voltar às configurações"
        />
        <SettingsSectionEditor section={settingsSection.id} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Configurações"
        description="Dados da empresa, identidade visual e acesso aos usuários."
      />
      {body}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Visão geral                                                                */
/* -------------------------------------------------------------------------- */

function OverviewSection() {
  const { can } = useSession();
  const canViewSettings = can(PERMISSIONS.SETTINGS_VIEW);
  const canAnyAdmin = ADMIN_LINKS.some((entry) => can(entry.permission));

  return (
    <div className="space-y-6">
      {canViewSettings ? (
        <section>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Empresa</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {SETTINGS_SECTIONS.map((entry) => (
              <SectionCard
                key={entry.id}
                to={`/configuracoes/${entry.id}`}
                icon={entry.icon}
                label={entry.label}
                description={entry.description}
              />
            ))}
          </div>
        </section>
      ) : null}

      {canAnyAdmin ? (
        <section>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Acesso</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {ADMIN_LINKS.filter((entry) => can(entry.permission)).map((entry) => (
              <SectionCard
                key={entry.to}
                to={entry.to}
                icon={entry.icon}
                label={entry.label}
                description={entry.description}
              />
            ))}
          </div>
        </section>
      ) : null}

      {!canViewSettings && !canAnyAdmin ? <RestrictedCard /> : null}
    </div>
  );
}

function SectionCard({
  to,
  icon,
  label,
  description,
}: {
  to: string;
  icon: ReactNode;
  label: string;
  description: string;
}) {
  return (
    <Link
      to={to}
      className="flex items-start gap-3 rounded-xl border border-slate-200 bg-surface p-4 transition hover:border-brand-300 hover:shadow-sm"
    >
      <span className="mt-0.5 text-slate-400">{icon}</span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-slate-800">{label}</span>
        <span className="mt-0.5 block text-xs text-slate-500">{description}</span>
      </span>
    </Link>
  );
}

function RestrictedCard() {
  return (
    <Card>
      <EmptyState
        title="Acesso restrito"
        description="Sua função não inclui configurações do sistema. Se precisar de acesso, solicite ao administrador uma alteração de perfil."
      />
    </Card>
  );
}

/* -------------------------------------------------------------------------- */
/* Editor genérico das seções de regras                                       */
/* -------------------------------------------------------------------------- */

function SettingsSectionEditor({ section }: { section: string }) {
  const { can, refresh } = useSession();
  const toast = useToast();
  const state = useAsync(async () => {
    const result = await apiGet<{ items: SettingItem[] }>("/api/settings");
    return result.items;
  }, []);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [clearedSecrets, setClearedSecrets] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const manage = can(PERMISSIONS.SETTINGS_MANAGE);

  const items = useMemo(
    () => (state.data ?? []).filter((item) => item.definition?.section === section),
    [state.data, section],
  );

  const dirtyKeys = useMemo(
    () =>
      Object.keys(drafts).filter((key) => {
        const original = state.data?.find((item) => item.key === key);
        return original ? original.value !== drafts[key] : true;
      }),
    [drafts, state.data],
  );

  const pendingKeys = useMemo(
    () => new Set([...dirtyKeys, ...clearedSecrets]),
    [dirtyKeys, clearedSecrets],
  );

  const setValue = (key: string, value: string) => {
    setClearedSecrets((current) => {
      if (!current.has(key)) return current;
      const next = new Set(current);
      next.delete(key);
      return next;
    });
    setDrafts((current) => ({ ...current, [key]: value }));
  };

  const clearSecret = (key: string) => {
    setDrafts((current) => ({ ...current, [key]: "" }));
    setClearedSecrets((current) => new Set(current).add(key));
  };

  const cancelClear = (key: string) => {
    setClearedSecrets((current) => {
      const next = new Set(current);
      next.delete(key);
      return next;
    });
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    setErrors({});
    const values: Record<string, string> = {};
    for (const key of pendingKeys) {
      values[key] = drafts[key] ?? "";
    }
    try {
      await apiPatch("/api/settings", { values });
      toast.success("Configurações salvas.");
      setDrafts({});
      setClearedSecrets(new Set());
      state.reload();
      await refresh();
    } catch (cause) {
      setError(apiErrorMessage(cause));
      setErrors(fieldErrors(cause));
    } finally {
      setSaving(false);
    }
  };

  if (state.loading && !state.data) return <LoadingBlock />;
  if (state.error) return <ErrorBlock message={state.error} onRetry={state.reload} />;

  return (
    <Card padded={false}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 p-4">
        <p className="text-sm text-slate-600">
          Alterações entram em vigor na hora para todos os usuários e ficam registradas na auditoria.
        </p>
        {manage ? (
          <Button onClick={() => void save()} loading={saving} disabled={pendingKeys.size === 0}>
            Salvar alterações{pendingKeys.size > 0 ? ` (${pendingKeys.size})` : ""}
          </Button>
        ) : null}
      </div>

      <div className="space-y-4 p-4">
        {error ? <Alert tone="red">{error}</Alert> : null}

        {items.length === 0 ? (
          <EmptyState title="Nada por aqui" description="Esta seção não tem configurações publicadas." />
        ) : (
          items.map((item) => {
            const value = drafts[item.key] ?? item.value;
            const definition = item.definition;
            return (
              <div
                key={item.key}
                className="grid gap-2 rounded-lg border border-slate-200 p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] sm:items-start"
              >
                <div className="min-w-0">
                  <p className="font-mono text-xs text-slate-500">{item.key}</p>
                  <p className="mt-1 text-sm font-medium text-slate-800">
                    {definition?.description ?? item.description ?? "Sem descrição"}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Atualizada em {formatDateTime(item.updatedAt)}
                    {definition
                      ? ` · tipo: ${typeLabel(definition)}`
                      : " · fora do catálogo (somente leitura)"}
                  </p>
                </div>
                <div>
                  {definition ? (
                    <>
                      {definition.type === "boolean" ? (
                        <Checkbox
                          label={value === "true" ? "Ativado" : "Desativado"}
                          checked={value === "true"}
                          disabled={!manage}
                          onChange={(checked) => setValue(item.key, checked ? "true" : "false")}
                        />
                      ) : definition.type === "enum" ? (
                        <Select
                          value={value}
                          disabled={!manage}
                          onChange={(event) => setValue(item.key, event.target.value)}
                          aria-label={definition.description}
                        >
                          {(definition.options ?? []).map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                        </Select>
                      ) : definition.type === "integer" ? (
                        <Input
                          type="number"
                          value={value}
                          disabled={!manage}
                          min={definition.min}
                          max={definition.max}
                          invalid={Boolean(errors[item.key])}
                          onChange={(event) => setValue(item.key, event.target.value)}
                          aria-label={definition.description}
                        />
                      ) : definition.secret ? (
                        manage ? (
                          <div className="space-y-1">
                            <Input
                              type="password"
                              autoComplete="new-password"
                              value={value}
                              placeholder={
                                item.hasValue ? "(configurado - digite para substituir)" : "Não configurado"
                              }
                              invalid={Boolean(errors[item.key])}
                              onChange={(event) => setValue(item.key, event.target.value)}
                              aria-label={definition.description}
                            />
                            {item.hasValue && value === "" ? (
                              <button
                                type="button"
                                className="text-xs font-medium text-red-700 underline-offset-2 hover:underline"
                                onClick={() =>
                                  clearedSecrets.has(item.key)
                                    ? cancelClear(item.key)
                                    : clearSecret(item.key)
                                }
                              >
                                {clearedSecrets.has(item.key) ? "Cancelar remoção" : "Limpar credencial"}
                              </button>
                            ) : null}
                            {clearedSecrets.has(item.key) ? (
                              <p className="text-xs text-amber-700">A credencial será removida ao salvar.</p>
                            ) : null}
                          </div>
                        ) : (
                          <p className="rounded bg-slate-50 px-3 py-2 text-sm text-slate-600">
                            {item.hasValue ? "Configurado (valor oculto)" : "Não configurado"}
                          </p>
                        )
                      ) : (
                        <Input
                          value={value}
                          disabled={!manage}
                          invalid={Boolean(errors[item.key])}
                          onChange={(event) => setValue(item.key, event.target.value)}
                          aria-label={definition.description}
                        />
                      )}
                      {errors[item.key] ? (
                        <p className="mt-1 text-xs text-red-600">{errors[item.key]}</p>
                      ) : null}
                      {item.key === "company.timezone" ? (
                        <p className="mt-1 text-xs text-slate-500">
                          Fuso IANA, ex.: America/Sao_Paulo. Todo horário exibido usa este fuso.
                        </p>
                      ) : null}
                    </>
                  ) : (
                    <p className="break-words rounded bg-slate-50 px-3 py-2 font-mono text-sm text-slate-700">
                      {item.value}
                    </p>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </Card>
  );
}

function typeLabel(definition: SettingDefinition): string {
  const labels: Record<SettingDefinition["type"], string> = {
    string: "texto",
    boolean: "ligado/desligado",
    enum: "lista de opções",
    integer: "número inteiro",
  };
  return labels[definition.type];
}
