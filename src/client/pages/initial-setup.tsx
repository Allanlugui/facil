/**
 * Assistente de primeira configuração (0.31.0) — aparece UMA ÚNICA VEZ por
 * empresa, apenas enquanto `app.initialSetupRequired` for true (flag
 * `setup.completed_at` no banco). Passo 1: dados da companhia (salva logo).
 * Passo 2: estrutura inicial opcional. Passo 3: perfis opcionais + conclusão.
 */
import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { PERMISSIONS } from "@shared/permissions";
import { ApiError, apiErrorMessage, apiPost, apiPut } from "../lib/api";
import { useSession } from "../lib/session";
import { Button, Card, EmptyState, ProgressBar } from "../lib/ui";
import { StepCompany } from "../components/initial-setup/StepCompany";
import { StepRoles, type RoleSuggestion } from "../components/initial-setup/StepRoles";
import { StepStructure } from "../components/initial-setup/StepStructure";

const TOTAL_STEPS = 3;

export function InitialSetupPage() {
  const { app, can, refresh } = useSession();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);

  const isAdmin = can(PERMISSIONS.SETTINGS_MANAGE);

  if (!isAdmin) {
    if (app.initialSetupRequired) {
      return (
        <Card>
          <EmptyState
            title="Configuração inicial em andamento"
            description="Aguarde o administrador concluir a configuração inicial do sistema."
            action={
              <Link to="/perfil" className="text-sm font-medium text-brand-700 hover:underline">
                Ir para o meu perfil
              </Link>
            }
          />
        </Card>
      );
    }
    return <Navigate to="/" replace />;
  }

  if (!app.initialSetupRequired) {
    return (
      <Card>
        <EmptyState
          title="A configuração inicial já foi concluída"
          description="Este assistente aparece apenas uma vez por empresa. Ajustes posteriores ficam em Configurações."
          action={
            <Link to="/" className="text-sm font-medium text-brand-700 hover:underline">
              Voltar ao painel
            </Link>
          }
        />
      </Card>
    );
  }

  const finish = async (selected: RoleSuggestion[]) => {
    setBusy(true);
    setError(null);
    setWarnings([]);
    const skipped: string[] = [];
    try {
      for (const role of selected) {
        try {
          const created = await apiPost<{ id: string }>("/api/users/roles", {
            name: role.name,
            code: role.code,
            description: role.description,
          });
          await apiPut(`/api/users/roles/${created.id}/permissions`, {
            permissions: [...role.permissions],
          });
        } catch (cause) {
          if (cause instanceof ApiError && cause.status === 409) {
            skipped.push(`O perfil "${role.name}" já existia e foi ignorado.`);
            continue;
          }
          throw cause;
        }
      }
      await apiPost("/api/settings/complete-initial-setup", {});
      if (skipped.length > 0) setWarnings(skipped);
      await refresh();
      navigate("/", { replace: true });
    } catch (cause) {
      setError(apiErrorMessage(cause));
      setWarnings(skipped);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Configuração inicial do Facil</h1>
        <p className="mt-1 text-sm text-slate-600">
          Um guia rápido para deixar a empresa pronta. Tudo além dos dados da companhia é opcional
          e pode ser feito depois. Este assistente não aparece de novo após a conclusão.
        </p>
      </div>

      <div className="space-y-2">
        <ProgressBar value={(step / TOTAL_STEPS) * 100} label={`Passo ${step} de ${TOTAL_STEPS}`} />
        <ol className="flex flex-wrap gap-3 text-xs font-medium text-slate-500" aria-label="Etapas">
          <li className={step === 1 ? "text-brand-700" : undefined}>1. Dados da companhia</li>
          <li className={step === 2 ? "text-brand-700" : undefined}>2. Estrutura (opcional)</li>
          <li className={step === 3 ? "text-brand-700" : undefined}>3. Perfis (opcional) e conclusão</li>
        </ol>
      </div>

      <Card>
        {step === 1 ? <StepCompany onNext={() => setStep(2)} /> : null}
        {step === 2 ? (
          <StepStructure companyName={app.companyName} onContinue={() => setStep(3)} />
        ) : null}
        {step === 3 ? (
          <StepRoles busy={busy} error={error} warnings={warnings} onFinish={(chosen) => void finish(chosen)} />
        ) : null}
      </Card>

      {step > 1 && !busy ? (
        <div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setStep((current) => Math.max(1, current - 1))}
          >
            Voltar
          </Button>
        </div>
      ) : null}
    </div>
  );
}
