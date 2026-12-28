import { useEffect, useState, type CSSProperties } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { isHexColor, type PublicBrandingInfo } from "@shared/branding";
import { apiErrorMessage, apiGet } from "../lib/api";
import { useSession } from "../lib/session";
import { Logo, useBranding, useDarkSurface } from "../lib/brand";
import { useAppVersion } from "../lib/version";
import { Alert, Button, Field, Input } from "../lib/ui";

interface LocationState {
  from?: string;
}

export function LoginPage() {
  const { login, startupError, app } = useSession();
  const version = useAppVersion();
  const dark = useDarkSurface();
  const branding = useBranding();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [publicBranding, setPublicBranding] = useState<PublicBrandingInfo | null>(null);

  const redirectTo = (location.state as LocationState | null)?.from ?? "/";
  const slug = (searchParams.get("empresa") ?? "").trim().toLowerCase();

  // Login com marca por empresa (F4): `?empresa=<slug>` resolve a identidade
  // pública da empresa; sem slug ou slug inválido, segue a marca padrão.
  useEffect(() => {
    if (!slug) {
      setPublicBranding(null);
      return;
    }
    let cancelled = false;
    apiGet<PublicBrandingInfo>("/api/branding/public", { slug })
      .then((result) => {
        if (!cancelled) setPublicBranding(result);
      })
      .catch(() => {
        if (!cancelled) setPublicBranding(null);
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  useEffect(() => {
    if (!publicBranding) return;
    if (publicBranding.favicon) {
      const favicon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
      if (favicon) favicon.href = publicBranding.favicon;
    }
    if (isHexColor(publicBranding.primaryColor)) {
      const root = document.documentElement;
      root.style.setProperty("--color-brand-600", publicBranding.primaryColor);
      root.style.setProperty("--color-brand-700", publicBranding.primaryColor);
    }
  }, [publicBranding]);

  const wallpaper = publicBranding?.loginBackground ?? branding.loginBackground;
  const logoLight = publicBranding?.logoLight ?? branding.logoLight;
  const logoDark = publicBranding?.logoDark ?? branding.logoDark;
  const displayName = publicBranding?.displayName ?? app.companyName;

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
    <div className="relative flex min-h-full items-center justify-center overflow-hidden px-4 py-10">
      {/* Papel de parede do login (D-28): foto da operação + véu escuro para o
          cartão branco ler bem em qualquer tela. */}
      <img
        src={wallpaper}
        alt=""
        aria-hidden
        className="absolute inset-0 h-full w-full object-cover"
      />
      <div className="absolute inset-0 bg-slate-900/55" aria-hidden />

      <div className="relative w-full max-w-sm">
        <form
          onSubmit={submit}
          className="facil-login-card space-y-4 rounded-xl border border-slate-200 bg-surface p-5 shadow-xl"
        >
          <div className="facil-logo-in flex flex-col items-center gap-1 pb-1">
            <Logo dark={dark} className="h-12 w-auto" src={dark ? logoDark : logoLight} />
            <p className="text-sm text-slate-600">
              {publicBranding?.displayName ?? "Facil — Gestão de Facilities"}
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

        <p className="facil-login-item mt-4 text-center text-xs text-white/90" style={{ "--reveal-i": 4 } as CSSProperties}>
          Esqueceu a senha?{" "}
          <Link to="/suporte?tipo=senha" className="font-medium text-white hover:underline">
            Clique aqui
          </Link>{" "}
          para falar com o suporte.{" "}
          <Link to="/setup" className="font-medium text-white hover:underline">
            Instalação inicial
          </Link>
        </p>
        <p className="facil-login-item mt-6 text-center text-[11px] text-white/80 [text-shadow:0_1px_3px_rgba(0,0,0,0.55)]" style={{ "--reveal-i": 5 } as CSSProperties}>
          © 2026 {displayName ?? "CorpServices Group"} · desenvolvimento assinado por Allan Luiz Silveira Lima
          {version ? ` · v${version}` : null}
        </p>
      </div>
    </div>
  );
}
