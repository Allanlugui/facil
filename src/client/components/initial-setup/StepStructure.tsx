/**
 * Passo 2 do assistente (opcional): criar unidade inicial. Sem obrigação —
 * "Pular por enquanto"/"Continuar" avançam sem criar nada. A estrutura pode
 * ser adicionada depois em Estrutura.
 */
import { useState, type FormEvent } from "react";
import { apiErrorMessage, apiPost } from "../../lib/api";
import { Alert, Button, Field, Input } from "../../lib/ui";

export function StepStructure({
  companyName,
  onContinue,
}: {
  companyName: string | null;
  onContinue: () => void;
}) {
  const [name, setName] = useState("Matriz");
  const [code, setCode] = useState("MATRIZ");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<Array<{ name: string; code: string }>>([]);

  const createUnit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError("Informe o nome da unidade (mínimo 2 caracteres).");
      return;
    }
    if (code.trim().length < 1) {
      setError("Informe o código da unidade.");
      return;
    }
    setCreating(true);
    try {
      await apiPost("/api/structure/units", { name: name.trim(), code: code.trim() });
      setCreated((current) => [...current, { name: name.trim(), code: code.trim() }]);
      setName("Matriz");
      setCode("");
    } catch (cause) {
      setError(apiErrorMessage(cause));
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-slate-800">Estrutura inicial (opcional)</h2>
        <p className="mt-1 text-sm text-slate-600">
          Você pode criar uma unidade agora ou deixar para depois em Estrutura › Unidades. Locais
          (salas, almoxarifados) são cadastrados depois de criar a unidade.
        </p>
      </div>

      {companyName ? (
        <p className="text-xs text-slate-500">
          Empresa: <strong className="text-slate-700">{companyName}</strong>
        </p>
      ) : null}

      {created.length > 0 ? (
        <Alert tone="green">
          Unidade(s) criada(s): {created.map((unit) => `${unit.name} (${unit.code})`).join(", ")}.
        </Alert>
      ) : null}

      <form onSubmit={createUnit} className="space-y-3 rounded-xl border border-slate-200 p-4" noValidate>
        {error ? <Alert tone="red">{error}</Alert> : null}
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,0.8fr)]">
          <Field label="Nome da unidade" htmlFor="campo-unidade-nome">
            <Input
              id="campo-unidade-nome"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Matriz"
            />
          </Field>
          <Field label="Código" hint="Ex.: MATRIZ" htmlFor="campo-unidade-codigo">
            <Input
              id="campo-unidade-codigo"
              value={code}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
              placeholder="MATRIZ"
            />
          </Field>
        </div>
        <div>
          <Button type="submit" variant="secondary" loading={creating} disabled={code.trim().length < 1}>
            Criar unidade
          </Button>
        </div>
      </form>

      <div className="flex flex-wrap justify-end gap-2 pt-2">
        <Button type="button" variant="secondary" onClick={onContinue}>
          Pular por enquanto
        </Button>
        <Button type="button" onClick={onContinue}>
          Continuar
        </Button>
      </div>
    </div>
  );
}
