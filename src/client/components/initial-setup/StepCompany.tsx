/**
 * Passo 1 do assistente de primeira configuração (0.31.0): dados da
 * companhia (chaves company.* de Configurações > Geral). Carrega os valores
 * atuais da API e salva pelo mesmo endpoint da aba Geral (PATCH /api/settings).
 */
import { useEffect, useState, type FormEvent } from "react";
import { apiErrorMessage, apiGet, apiPatch, fieldErrors } from "../../lib/api";
import { Alert, Button, Field, Input, LoadingBlock, Select } from "../../lib/ui";

interface SettingItem {
  key: string;
  value: string;
}

const TIMEZONES = [
  "America/Sao_Paulo",
  "America/Fortaleza",
  "America/Recife",
  "America/Belem",
  "America/Manaus",
  "America/Cuiaba",
  "America/Rio_Branco",
  "America/Porto_Velho",
  "America/Boa_Vista",
  "America/Maceio",
  "America/Bahia",
  "America/Araguaina",
];

const FIELD_KEYS = [
  "company.name",
  "company.legal_name",
  "company.trade_name",
  "company.cnpj",
  "company.phone",
  "company.email",
  "company.address",
  "company.timezone",
] as const;

type CompanyFields = Record<(typeof FIELD_KEYS)[number], string>;

const EMPTY_FIELDS: CompanyFields = {
  "company.name": "",
  "company.legal_name": "",
  "company.trade_name": "",
  "company.cnpj": "",
  "company.phone": "",
  "company.email": "",
  "company.address": "",
  "company.timezone": "America/Sao_Paulo",
};

export function StepCompany({ onNext }: { onNext: () => void }) {
  const [loaded, setLoaded] = useState<CompanyFields | null>(null);
  const [fields, setFields] = useState<CompanyFields>(EMPTY_FIELDS);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const load = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const result = await apiGet<{ items: SettingItem[] }>("/api/settings");
      const values = new Map(result.items.map((item) => [item.key, item.value]));
      const next = { ...EMPTY_FIELDS };
      for (const key of FIELD_KEYS) {
        next[key] = values.get(key) ?? next[key];
      }
      setLoaded(next);
      setFields(next);
    } catch (cause) {
      setLoadError(apiErrorMessage(cause));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const value = (key: (typeof FIELD_KEYS)[number]) => fields[key];
  const set = (key: (typeof FIELD_KEYS)[number], next: string) =>
    setFields((current) => ({ ...current, [key]: next }));

  const isDirty =
    loaded !== null && FIELD_KEYS.some((key) => (fields[key] ?? "").trim() !== (loaded[key] ?? "").trim());
  const hasName = fields["company.name"].trim().length >= 2;
  const timezoneOptions = TIMEZONES.includes(fields["company.timezone"])
    ? TIMEZONES
    : [fields["company.timezone"], ...TIMEZONES];

  const persist = async (): Promise<boolean> => {
    if (!hasName) {
      setErrors({ "company.name": "Informe o nome exibido da empresa (mínimo 2 caracteres)." });
      setError("Preencha o nome exibido para continuar.");
      return false;
    }
    setSaving(true);
    setError(null);
    setErrors({});
    try {
      const values: Record<string, string> = {};
      for (const key of FIELD_KEYS) values[key] = (fields[key] ?? "").trim();
      // company.name/timezone não podem ficar vazios; os demais aceitam vazio.
      await apiPatch("/api/settings", { values });
      setLoaded({ ...fields });
      return true;
    } catch (cause) {
      setError(apiErrorMessage(cause));
      setErrors(fieldErrors(cause));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (await persist()) onNext();
  };

  const continueWithoutChanges = async () => {
    if (isDirty) {
      if (await persist()) onNext();
      return;
    }
    onNext();
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-slate-800">Dados da companhia</h2>
        <p className="mt-1 text-sm text-slate-600">
          Informações exibidas no sistema e nos documentos. Você pode ajustar tudo depois em
          Configurações › Geral.
        </p>
      </div>

      {loading && !loaded ? (
        <LoadingBlock />
      ) : loadError ? (
        <div className="space-y-2">
          <Alert tone="red">{loadError}</Alert>
          <Button variant="secondary" onClick={() => void load()}>
            Tentar de novo
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          {error ? <Alert tone="red">{error}</Alert> : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nome exibido" required htmlFor="campo-company-name" error={errors["company.name"]}>
              <Input
                id="campo-company-name"
                value={value("company.name")}
                invalid={Boolean(errors["company.name"])}
                onChange={(event) => set("company.name", event.target.value)}
                placeholder="Ex.: CorpServices Group"
              />
            </Field>
            <Field label="Fuso horário" htmlFor="campo-company-timezone">
              <Select
                id="campo-company-timezone"
                value={value("company.timezone")}
                onChange={(event) => set("company.timezone", event.target.value)}
              >
                {timezoneOptions.map((zone) => (
                  <option key={zone} value={zone}>
                    {zone}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Razão social" htmlFor="campo-company-legal-name" error={errors["company.legal_name"]}>
              <Input
                id="campo-company-legal-name"
                value={value("company.legal_name")}
                onChange={(event) => set("company.legal_name", event.target.value)}
              />
            </Field>
            <Field label="Nome fantasia" htmlFor="campo-company-trade-name">
              <Input
                id="campo-company-trade-name"
                value={value("company.trade_name")}
                onChange={(event) => set("company.trade_name", event.target.value)}
              />
            </Field>
            <Field label="CNPJ" htmlFor="campo-company-cnpj">
              <Input
                id="campo-company-cnpj"
                value={value("company.cnpj")}
                onChange={(event) => set("company.cnpj", event.target.value)}
              />
            </Field>
            <Field label="Telefone" htmlFor="campo-company-phone">
              <Input
                id="campo-company-phone"
                value={value("company.phone")}
                onChange={(event) => set("company.phone", event.target.value)}
              />
            </Field>
            <Field label="E-mail institucional" htmlFor="campo-company-email">
              <Input
                id="campo-company-email"
                type="email"
                value={value("company.email")}
                onChange={(event) => set("company.email", event.target.value)}
              />
            </Field>
            <Field label="Endereço" htmlFor="campo-company-address">
              <Input
                id="campo-company-address"
                value={value("company.address")}
                onChange={(event) => set("company.address", event.target.value)}
              />
            </Field>
          </div>
          <div className="flex flex-wrap justify-end gap-2 pt-2">
            {loaded !== null && loaded["company.name"].trim().length >= 2 ? (
              <Button
                type="button"
                variant="secondary"
                loading={saving}
                onClick={() => void continueWithoutChanges()}
              >
                Continuar sem alterar
              </Button>
            ) : null}
            <Button type="submit" loading={saving} disabled={!hasName}>
              Salvar e continuar
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
