/**
 * Passo 3 do assistente (opcional): sugerir perfis comuns (desmarcados por
 * padrão) e concluir a configuração inicial. O perfil Administrador já tem
 * acesso total; os perfis extras podem ser criados depois em Usuários.
 */
import { useState } from "react";
import { PERMISSIONS } from "@shared/permissions";
import { Alert, Button } from "../../lib/ui";

export interface RoleSuggestion {
  code: string;
  name: string;
  description: string;
  permissions: readonly string[];
}

export const ROLE_SUGGESTIONS: readonly RoleSuggestion[] = [
  {
    code: "solicitante",
    name: "Solicitante de serviços",
    description: "Abre e acompanha chamados.",
    permissions: [PERMISSIONS.TICKETS_VIEW, PERMISSIONS.TICKETS_CREATE],
  },
  {
    code: "tecnico",
    name: "Técnico de manutenção",
    description: "Executa ordens de serviço e registra materiais.",
    permissions: [
      PERMISSIONS.TICKETS_VIEW,
      PERMISSIONS.WORKORDERS_VIEW,
      PERMISSIONS.WORKORDERS_EXECUTE,
      PERMISSIONS.WORKORDERS_MATERIAL,
    ],
  },
  {
    code: "comprador",
    name: "Comprador",
    description: "Solicita e acompanha compras.",
    permissions: [PERMISSIONS.PURCHASES_VIEW, PERMISSIONS.PURCHASES_CREATE],
  },
];

export function StepRoles({
  busy,
  error,
  warnings,
  onFinish,
}: {
  busy: boolean;
  error: string | null;
  warnings: string[];
  onFinish: (selected: RoleSuggestion[]) => void;
}) {
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const toggle = (code: string, checked: boolean) => {
    setSelected((current) => {
      const next = new Set(current);
      if (checked) next.add(code);
      else next.delete(code);
      return next;
    });
  };

  const chosen = ROLE_SUGGESTIONS.filter((entry) => selected.has(entry.code));

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-slate-800">Perfis de acesso (opcional)</h2>
        <p className="mt-1 text-sm text-slate-600">
          O perfil Administrador já tem acesso total. Você pode criar perfis adicionais agora ou
          depois em Configurações › Usuários.
        </p>
      </div>

      {error ? <Alert tone="red">{error}</Alert> : null}
      {warnings.map((warning) => (
        <Alert key={warning} tone="amber">
          {warning}
        </Alert>
      ))}

      <fieldset className="space-y-2 rounded-xl border border-slate-200 p-4">
        <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
          Sugestões de perfis
        </legend>
        {ROLE_SUGGESTIONS.map((entry) => (
          <label
            key={entry.code}
            className="flex items-start gap-3 rounded-lg px-2 py-2 hover:bg-slate-50"
          >
            <input
              type="checkbox"
              className="mt-0.5 size-4 rounded border-slate-300 text-brand-700 focus:ring-brand-600"
              checked={selected.has(entry.code)}
              onChange={(event) => toggle(entry.code, event.target.checked)}
            />
            <span>
              <span className="block text-sm font-medium text-slate-800">{entry.name}</span>
              <span className="block text-xs text-slate-500">
                {entry.description} Código: <code className="font-mono">{entry.code}</code>
              </span>
            </span>
          </label>
        ))}
      </fieldset>

      <div className="flex justify-end pt-2">
        <Button type="button" loading={busy} onClick={() => onFinish(chosen)}>
          Concluir configuração inicial
        </Button>
      </div>
    </div>
  );
}
