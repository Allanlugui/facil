import { useEffect, useState, type CSSProperties } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { BRANDING_DEFAULTS, isHexColor, type PublicBrandingInfo } from "@shared/branding";
import { apiErrorMessage, apiGet } from "../lib/api";
import { useSession } from "../lib/session";
import { Logo, useBranding, useDarkSurface } from "../lib/brand";
import { useAppVersion } from "../lib/version";
import { Alert, Button, Field, Input } from "../lib/ui";

interface LocationState {
  from?: string;
}

/**
 * Login do Facil (D-103, 0.33.1).
 *
 * Dois modos, um único componente:
 *  - link genérico `/login` (sem `slug`): SOMENTE identidade do produto Facil
 *    (defaults estáticos de `useBranding()`); nunca consulta marca de tenant
 *    e ignora o legado `?empresa=`;
 *  - link personalizado `/acesso/:slug` (modo tenant): resolve a marca da
 *    empresa pelo slug do path (`GET /api/branding/public?slug=`) e a aplica
 *    já na tela de login; slug inexistente/inativo cai de volta no produto.
 */
export function LoginPage() {
  const { login, startupError, app } = useSession();
  const version = useAppVersion();
  const dark = useDarkSurface();
  const branding = useBranding();
  const navigate = useNavigate();
  const location = useLocation();
  const params = useParams<{ slug?: string }>();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tenantBranding, setTenantBranding] = useState<PublicBrandingInfo | null>(null);

  const redirectTo = (location.state as LocationState | null)?.from ?? "/";
  const slug = (params.slug ?? "").trim().toLowerCase();

  // Marca do cliente APENAS no link personalizado `/acesso/<slug>`.
  useEffect(() => {
    setTenantBranding(null);
    if (!slug) return;
    let cancelled = false;
    apiGet<PublicBrandingInfo>("/api/branding/public", { slug })
      .then((result) => {
        if (!cancelled) setTenantBranding(result);
      })
      .catch(() => {
        // Slug inválido/inexistente/inativo: segue o login genérico Facil.
        if (!cancelled) setTenantBranding(null);
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  // Cor primária do tenant só enquanto o link personalizado estiver aberto;
  // ao sair (ou em slug inválido) volta a cor do produto Facil.
  useEffect(() => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    const color =
      tenantBranding && isHexColor(tenantBranding.primaryColor)
        ? tenantBranding.primaryColor
        : BRANDING_DEFAULTS.primaryColor;
    root.style.setProperty("--color-brand-600", color);
    root.style.setProperty("--color-brand-700", color);
    return () => {
      root.style.setProperty("--color-brand-600", BRANDING_DEFAULTS.primaryColor);
      root.style.setProperty("--color-brand-700", BRANDING_DEFAULTS.primaryColor);
    };
  }, [tenantBranding]);

  const wallpaper = tenantBranding?.loginBackground ?? branding.loginBackground;
  const logoLight = tenantBranding?.logoLight ?? branding.logoLight;
  const logoDark = tenantBranding?.logoDark ?? branding.logoDark;
  const displayName = tenantBranding?.displayName ?? app.companyName;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await login(email, password);
      navigate(redirectTo, { replace: true });
    } catch (cause) {
      setError(apiErrorMessage(cause));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-full items-center justify-end overflow-hidden px-4 py-10 md:pr-[5vw]">
      {/* Papel de parede do login (D-28): foto da operação + véu escuro. Desde
          a 0.33.2 o formulário flutua TRANSPARENTE na lateral direita sobre a
          imagem; só as caixas de texto (e o botão/alerta) têm fundo. */}
      <img
        src={wallpaper}
        alt=""
        aria-hidden
        className="absolute inset-0 h-full w-full object-cover"
      />
      <div className="absolute inset-0 bg-slate-900/55" aria-hidden />

      <div className="facil-login-floating relative w-full shrink-0 md:w-[400px]">
        <form onSubmit={submit} className="facil-login-form space-y-4">
          <div className="facil-logo-in flex flex-col items-start gap-1 pb-1">
            <Logo dark={dark} className="h-12 w-auto" src={dark ? logoDark : logoLight} />
            <p className="text-sm text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.55)]">
              {tenantBranding?.displayName ?? "Facil — Gestão de Facilities"}
            </p>
          </div>
          {startupError && !error ? (
            <div key={startupError} className="facil-pop-in">
              <Alert tone="amber">{startupError}</Alert>
            </div>
          ) : null}
          {error ? (
            <div key={error} className="facil-pop-in">
              <Alert tone="red">{error}</Alert>
            </div>
          ) : null}

          <Field label="E-mail" required htmlFor="email" className="facil-login-item" style={{ "--reveal-i": 1 } as CSSProperties}>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="voce@empresa.com.br"
              autoComplete="username"
              autoFocus
              required
            />
          </Field>

          <Field label="Senha" required htmlFor="password" className="facil-login-item" style={{ "--reveal-i": 2 } as CSSProperties}>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
          </Field>

          <Button type="submit" className="facil-login-item w-full" style={{ "--reveal-i": 3 } as CSSProperties} loading={submitting}>
            Entrar
          </Button>
        </form>

        <p className="facil-login-item mt-4 text-left text-xs text-white/90" style={{ "--reveal-i": 4 } as CSSProperties}>
          Esqueceu a senha?{" "}
          <Link to="/suporte?tipo=senha" className="font-medium text-white hover:underline">
            Clique aqui
          </Link>{" "}
          para falar com o suporte.{" "}
          <Link to="/setup" className="font-medium text-white hover:underline">
            Instalação inicial
          </Link>
        </p>
        <p className="facil-login-item mt-6 text-left text-[11px] text-white/80 [text-shadow:0_1px_3px_rgba(0,0,0,0.55)]" style={{ "--reveal-i": 5 } as CSSProperties}>
          © 2026 {displayName ?? "Facil"} · desenvolvimento assinado por Allan Luiz Silveira Lima
          {version ? ` · v${version}` : null}
        </p>
      </div>
    </div>
  );
}
