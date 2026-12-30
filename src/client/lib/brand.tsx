import { defaultBranding, type BrandingInfo } from "@shared/branding";
import { resolveEffectiveLogo } from "./logo-resolver";
import { useSession } from "./session";
import { resolveTheme } from "./theme";

/**
 * Identidade visual (marca do cliente) aplicada no sistema.
 *
 * Os arquivos processados padrão ficam em `src/client/public/branding/` e
 * entram no build junto com o aplicativo. Cada empresa pode sobrescrever os
 * slots (logo claro/escuro, fundo do login e capa da home) em
 * Configurações › Identidade Visual; sem sobrescrita, a interface usa
 * exatamente os arquivos padrão (Fase F4). Nada aqui depende de CDN: tudo é
 * servido pelo próprio Worker.
 */

/** Marca resolvida da sessão, com fallback seguro para os padrões estáticos. */
export function useBranding(): BrandingInfo {
  const { app } = useSession();
  return app.branding ?? defaultBranding();
}

export function Logo({
  dark = false,
  className = "h-9 w-auto",
  src,
}: {
  dark?: boolean;
  className?: string;
  /** Sobrescreve a marca da sessão (ex.: login por slug antes de autenticar). */
  src?: string;
}) {
  const branding = useBranding();
  // `src` explícito (login público por slug) tem prioridade; sem override,
  // escolhe a logo da empresa para a superfície, com fallback do outro slot
  // personalizado (nunca troca pela marca padrão se o cliente personalizou).
  const resolved = src ?? resolveEffectiveLogo(branding, dark, false);
  return (
    <img
      src={resolved}
      alt="Logotipo da empresa"
      className={className}
      draggable={false}
    />
  );
}

/**
 * Marca do menu lateral recolhido (0.31.6).
 *
 * Prioridade: slot dedicado `logoMark` ("Logo do menu fechado") quando
 * cadastrado; sem ele, cai na logo personalizada do menu aberto (para quem
 * ainda não enviou a do fechado nunca ver o símbolo do produto); empresa sem
 * nenhum upload recebe o símbolo padrão do produto Facil (`logo-mark*.webp`).
 * A logo do menu aberto (`Logo`) nunca usa `logoMark` — são arquivos distintos,
 * cada um com a proporção livre da marca.
 */
export function LogoMark({
  dark = false,
  className = "h-8 w-8",
}: {
  dark?: boolean;
  className?: string;
}) {
  const branding = useBranding();
  const src = resolveEffectiveLogo(branding, dark, true);
  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      className={`${className} object-contain`}
      style={{ objectFit: "contain", objectPosition: "center" }}
      draggable={false}
    />
  );
}

/**
 * Verdadeiro quando o tema efetivo é o Noturno — aí as superfícies do sistema
 * (menu lateral, cartão do login, tela de carregamento) são escuras e o logo
 * precisa ser o de texto claro.
 */
export function useDarkSurface(): boolean {
  const { user, app } = useSession();
  return resolveTheme(user?.theme, app?.theme) === "escuro";
}
