import { defaultBranding, type BrandingInfo } from "@shared/branding";
import { useSession } from "./session";
import { resolveTheme } from "./theme";

/**
 * Identidade visual (marca do cliente) aplicada no sistema.
 *
 * Os arquivos processados padrão ficam em `src/client/public/branding/` e
 * entram no build junto com o aplicativo. Cada empresa pode sobrescrever os
 * slots (logo claro/escuro, favicon, fundo do login e capa da home) em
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
  const resolved = src ?? (dark ? branding.logoDark : branding.logoLight);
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
 * Símbolo compacto (só o círculo "Corp"), para o menu lateral recolhido.
 *
 * É um arquivo próprio — recorte quadrado da marca, com o mesmo desenho
 * vazado — em vez de recortar o logo horizontal por CSS: assim o símbolo
 * aparece inteiro, centrado, sem depender da largura da barra.
 */
export function LogoMark({
  dark = false,
  className = "h-8 w-8",
}: {
  dark?: boolean;
  className?: string;
}) {
  return (
    <img
      src={dark ? "/branding/logo-mark-dark.webp" : "/branding/logo-mark.webp"}
      alt=""
      aria-hidden="true"
      className={className}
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
