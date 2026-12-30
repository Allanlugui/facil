import { useMemo, useState } from "react";
import {
  BRANDING_DEFAULTS,
  BRANDING_SLOT_IDS,
  isHexColor,
  type BrandingInfo,
  type BrandingSlotId,
} from "@shared/branding";
import { PERMISSIONS } from "@shared/permissions";
import { apiDelete, apiErrorMessage, apiGet, apiPatch, apiPost } from "../lib/api";
import { useAsync } from "../lib/hooks";
import { useSession } from "../lib/session";
import { Alert, Button, Card, ErrorBlock, Field, Input, LoadingBlock, useToast } from "../lib/ui";

/**
 * Configurações › Geral › Identidade Visual (Fase F4, release 0.26.0).
 *
 * Edita o nome de exibição, a cor principal e as seis imagens da marca da
 * empresa (o favicon é sempre o do produto Facil). Cada imagem é enviada ao
 * Worker (validação por assinatura no servidor) e o objeto fica no R2 do
 * próprio tenant; sem personalização, os slots usam exatamente os arquivos
 * padrão de `/branding/*`.
 *
 * 0.31.6/0.31.7: quatro campos de logomarca independentes — "Logo do menu
 * aberto (tema claro/escuro)" (`logo-light`/`logo-dark`) e "Logo do menu
 * fechado (tema claro/escuro)" (`logo-mark`/`logo-mark-dark`) —, arquivos
 * diferentes (PNG/JPG/WebP, qualquer proporção, nunca .ico).
 */

interface BrandingSettingItem {
  key: string;
  value: string;
  hasValue?: boolean;
}

interface BrandingSettingsResponse {
  items: BrandingSettingItem[];
  branding: BrandingInfo;
}

type SlotSettingKey =
  | "brand.logo_light"
  | "brand.logo_dark"
  | "brand.logo_mark"
  | "brand.logo_mark_dark"
  | "brand.login_background"
  | "brand.home_cover";

interface SlotMeta {
  label: string;
  hint: string;
  accept: string;
  settingKey: SlotSettingKey;
  previewUrl: keyof Pick<
    BrandingInfo,
    "logoLight" | "logoDark" | "logoMark" | "logoMarkDark" | "loginBackground" | "homeCover"
  >;
  previewClass: string;
}

const SLOT_META: Record<BrandingSlotId, SlotMeta> = {
  "logo-light": {
    label: "Logo do menu aberto (tema claro)",
    hint: "Logomarca exibida quando o menu lateral está aberto em fundos claros (PNG, JPG ou WebP, até 1 MB, qualquer proporção).",
    accept: "image/png,image/jpeg,image/webp",
    settingKey: "brand.logo_light",
    previewUrl: "logoLight",
    previewClass: "h-16 w-auto max-w-[220px] object-contain rounded border border-slate-200 bg-white p-2",
  },
  "logo-dark": {
    label: "Logo do menu aberto (tema escuro)",
    hint: "Logomarca exibida quando o menu lateral está aberto em fundos escuros e tema Noturno (PNG, JPG ou WebP, até 1 MB, qualquer proporção).",
    accept: "image/png,image/jpeg,image/webp",
    settingKey: "brand.logo_dark",
    previewUrl: "logoDark",
    previewClass: "h-16 w-auto max-w-[220px] object-contain rounded border border-slate-700 bg-slate-900 p-2",
  },
  "logo-mark": {
    label: "Logo do menu fechado (tema claro)",
    hint: "Versão da logomarca para o menu lateral fechado em fundos claros (PNG, JPG ou WebP, até 1 MB, qualquer proporção — exibida inteira, sem cortar nem distorcer).",
    accept: "image/png,image/jpeg,image/webp",
    settingKey: "brand.logo_mark",
    previewUrl: "logoMark",
    previewClass: "h-16 w-16 object-contain rounded border border-slate-200 bg-white p-2",
  },
  "logo-mark-dark": {
    label: "Logo do menu fechado (tema escuro)",
    hint: "Versão da logomarca para o menu lateral fechado em fundos escuros e tema Noturno (PNG, JPG ou WebP, até 1 MB, qualquer proporção — exibida inteira, sem cortar nem distorcer).",
    accept: "image/png,image/jpeg,image/webp",
    settingKey: "brand.logo_mark_dark",
    previewUrl: "logoMarkDark",
    previewClass: "h-16 w-16 object-contain rounded border border-slate-700 bg-slate-900 p-2",
  },
  "login-background": {
    label: "Fundo da tela de login",
    hint: "PNG, JPG ou WebP, até 5 MB. Imagem de fundo exibida antes do login.",
    accept: "image/png,image/jpeg,image/webp",
    settingKey: "brand.login_background",
    previewUrl: "loginBackground",
    previewClass: "h-24 w-full max-w-[320px] object-cover rounded border border-slate-200 bg-slate-100",
  },
  "home-cover": {
    label: "Capa da tela inicial",
    hint: "PNG, JPG ou WebP, até 5 MB. Faixa de topo dos painéis iniciais.",
    accept: "image/png,image/jpeg,image/webp",
    settingKey: "brand.home_cover",
    previewUrl: "homeCover",
    previewClass: "h-24 w-full max-w-[320px] object-cover rounded border border-slate-200 bg-slate-100",
  },
};

export function BrandingSection() {
  const { can, reloadAppInfo } = useSession();
  const toast = useToast();
  const manage = can(PERMISSIONS.SETTINGS_MANAGE);

  const state = useAsync(async () => {
    return apiGet<BrandingSettingsResponse>("/api/settings");
  }, []);

  const items = state.data?.items ?? [];
  const branding = state.data?.branding ?? null;

  const itemValue = (key: string) => items.find((item) => item.key === key)?.value ?? "";
  // O GET /api/settings projeta só o catálogo; as imagens da marca chegam em
  // `branding` como URLs resolvidas — é personalizada quando difere do padrão.
  const slotIsCustom = (meta: SlotMeta) =>
    Boolean(branding && branding[meta.previewUrl] !== BRANDING_DEFAULTS[meta.previewUrl]);

  const [displayDraft, setDisplayDraft] = useState<string | null>(null);
  const [colorDraft, setColorDraft] = useState<string | null>(null);
  const [savingText, setSavingText] = useState(false);
  const [textError, setTextError] = useState<string | null>(null);
  const [files, setFiles] = useState<Partial<Record<BrandingSlotId, File | null>>>({});
  const [inputGeneration, setInputGeneration] = useState(0);
  const [busySlot, setBusySlot] = useState<BrandingSlotId | null>(null);

  const currentDisplay = displayDraft ?? itemValue("brand.display_name");
  const currentColor = colorDraft ?? itemValue("brand.primary_color");
  const colorPickerValue = isHexColor(currentColor)
    ? currentColor
    : branding?.primaryColor ?? BRANDING_DEFAULTS.primaryColor;

  const textDirty = useMemo(() => {
    if (displayDraft === null && colorDraft === null) return false;
    const savedDisplay = itemValue("brand.display_name");
    const savedColor = itemValue("brand.primary_color");
    return (displayDraft ?? savedDisplay) !== savedDisplay || (colorDraft ?? savedColor) !== savedColor;
  }, [displayDraft, colorDraft, items]);

  const saveText = async () => {
    const displayName = currentDisplay.trim();
    const primaryColor = currentColor.trim().toLowerCase();
    if (displayName.length > 80) {
      setTextError("O nome da identidade visual pode ter no máximo 80 caracteres.");
      return;
    }
    if (primaryColor !== "" && !isHexColor(primaryColor)) {
      setTextError("A cor principal deve estar no formato hexadecimal #rrggbb.");
      return;
    }
    setSavingText(true);
    setTextError(null);
    try {
      await apiPatch("/api/settings", {
        values: {
          "brand.display_name": displayName,
          "brand.primary_color": primaryColor,
        },
      });
      toast.success("Identidade visual atualizada.");
      setDisplayDraft(null);
      setColorDraft(null);
      state.reload();
      await reloadAppInfo();
    } catch (cause) {
      setTextError(apiErrorMessage(cause));
    } finally {
      setSavingText(false);
    }
  };

  const uploadSlot = async (slot: BrandingSlotId) => {
    const file = files[slot] ?? null;
    if (!file) {
      toast.error("Selecione uma imagem antes de enviar.");
      return;
    }
    setBusySlot(slot);
    try {
      const form = new FormData();
      form.append("file", file);
      await apiPost(`/api/settings/branding/${slot}`, form);
      toast.success(`${SLOT_META[slot].label}: imagem atualizada.`);
      setFiles((current) => ({ ...current, [slot]: null }));
      setInputGeneration((value) => value + 1);
      state.reload();
      await reloadAppInfo();
    } catch (cause) {
      toast.error(apiErrorMessage(cause));
    } finally {
      setBusySlot(null);
    }
  };

  const removeSlot = async (slot: BrandingSlotId) => {
    setBusySlot(slot);
    try {
      await apiDelete(`/api/settings/branding/${slot}`);
      toast.success(`${SLOT_META[slot].label}: imagem removida (voltou ao padrão).`);
      state.reload();
      await reloadAppInfo();
    } catch (cause) {
      toast.error(apiErrorMessage(cause));
    } finally {
      setBusySlot(null);
    }
  };

  const logoSlots: Array<{ label: string; saved: boolean }> = [
    { label: SLOT_META["logo-light"].label, saved: slotIsCustom(SLOT_META["logo-light"]) },
    { label: SLOT_META["logo-dark"].label, saved: slotIsCustom(SLOT_META["logo-dark"]) },
    { label: SLOT_META["logo-mark"].label, saved: slotIsCustom(SLOT_META["logo-mark"]) },
    { label: SLOT_META["logo-mark-dark"].label, saved: slotIsCustom(SLOT_META["logo-mark-dark"]) },
  ];
  const anyLogoSaved = logoSlots.some((slot) => slot.saved);
  const missingLogos = logoSlots.filter((slot) => !slot.saved).map((slot) => slot.label);

  if (state.loading && !state.data) return <LoadingBlock />;
  if (state.error) return <ErrorBlock message={state.error} onRetry={state.reload} />;

  return (
    <Card className="mt-6">
      <div className="space-y-5">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Identidade Visual</h2>
          <p className="mt-1 text-sm text-slate-600">
            Nome, cor e imagens da marca desta empresa. Campos vazios mantêm a identidade padrão do
            sistema. As imagens são validadas no servidor e servidas pelo próprio sistema.
          </p>
        </div>

        <Alert
          tone="blue"
          title="Logos para o menu aberto e para o menu fechado, nos temas claro e escuro"
        >
          Envie a versão da sua logomarca para o menu aberto nos campos tema claro e tema escuro, e
          também a versão para o menu fechado nos dois campos de tema correspondentes. São arquivos de
          imagem comuns (PNG, JPG ou WebP), cada um com a proporção da sua marca. No menu aberto
          aparece a logo do menu aberto; ao fechar, ela sai na transição e aparece a logo do menu
          fechado do mesmo tema. Se você enviar apenas uma variante de um formato, ela será usada nos
          dois temas para você não perder sua marca.
        </Alert>

        {anyLogoSaved && missingLogos.length > 0 ? (
          <Alert tone="amber">
            {`Ainda falta cadastrar: ${missingLogos.join(", ")}. Se um tema ficar vazio, a variante enviada é usada nos dois temas.`}
          </Alert>
        ) : null}

        {textError ? <Alert tone="red">{textError}</Alert> : null}

        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,220px)]">
          <Field
            label="Nome de exibição"
            hint="Vazio usa o nome da empresa. Até 80 caracteres."
            htmlFor="branding-display-name"
          >
            <Input
              id="branding-display-name"
              value={currentDisplay}
              maxLength={80}
              disabled={!manage}
              placeholder={branding?.displayName ?? "Nome exibido na marca"}
              onChange={(event) => setDisplayDraft(event.target.value)}
            />
          </Field>
          <Field
            label="Cor principal"
            hint="Hexadecimal #rrggbb. Vazio usa a cor padrão."
            htmlFor="branding-primary-color"
          >
            <div className="flex items-center gap-2">
              <input
                type="color"
                aria-label="Selecionar cor principal"
                value={colorPickerValue}
                disabled={!manage}
                onChange={(event) => setColorDraft(event.target.value)}
                className="h-10 w-12 cursor-pointer rounded border border-slate-300 bg-white p-1"
              />
              <Input
                id="branding-primary-color"
                value={currentColor}
                maxLength={7}
                disabled={!manage}
                placeholder={BRANDING_DEFAULTS.primaryColor}
                onChange={(event) => setColorDraft(event.target.value)}
              />
            </div>
          </Field>
        </div>

        {manage ? (
          <div className="flex justify-end">
            <Button onClick={() => void saveText()} loading={savingText} disabled={!textDirty}>
              Salvar nome e cor
            </Button>
          </div>
        ) : null}

        <div className="space-y-4 border-t border-slate-100 pt-4">
          {BRANDING_SLOT_IDS.map((slot) => {
            const meta = SLOT_META[slot];
            const custom = slotIsCustom(meta);
            const previewSrc = branding?.[meta.previewUrl] ?? "";
            const busy = busySlot === slot;
            return (
              <div
                key={slot}
                className="grid gap-3 rounded-lg border border-slate-200 p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:items-start"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-800">{meta.label}</p>
                  <p className="mt-1 text-xs text-slate-500">{meta.hint}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {custom ? "Personalizado para esta empresa." : "Usando a imagem padrão do sistema."}
                  </p>
                  <div className="mt-3">
                    <input
                      key={`${slot}-${inputGeneration}`}
                      type="file"
                      accept={meta.accept}
                      disabled={!manage || busy}
                      aria-label={`Selecionar imagem de ${meta.label}`}
                      onChange={(event) =>
                        setFiles((current) => ({
                          ...current,
                          [slot]: event.target.files?.[0] ?? null,
                        }))
                      }
                      className="block w-full text-sm text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-medium file:text-slate-700 hover:file:bg-slate-200"
                    />
                  </div>
                  {manage ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        onClick={() => void uploadSlot(slot)}
                        loading={busy}
                        disabled={!files[slot]}
                      >
                        Enviar imagem
                      </Button>
                      {custom ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => void removeSlot(slot)}
                          disabled={busy}
                        >
                          Remover
                        </Button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
                <div className="min-w-0">
                  {previewSrc ? (
                    <img
                      src={previewSrc}
                      alt={`Pré-visualização de ${meta.label}`}
                      className={meta.previewClass}
                    />
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Card>
  );
}
