/**
 * Marca por slug — link personalizado de login (`/acesso/<slug>`, D-103).
 *
 * A regra do titular (0.33.1): o link genérico do sistema abre SEMPRE com a
 * identidade do produto Facil; apenas o link personalizado de um cliente
 * (`/acesso/<slug>`) mostra a identidade visual daquele cliente ANTES do
 * login. Este endpoint é a fonte allowlist SOMENTE-APRESENTAÇÃO consumida por
 * essa rota do cliente:
 *  - nunca devolve configurações, e-mails, usuários ou identificadores internos;
 *  - só empresa `active` e slug válido; inexistente/inativo/slug inválido
 *    respondem o MESMO 404 (anti-enumeração);
 *  - as URLs de mídia saem assinadas com TTL CURTO (~30 min) pelo mesmo
 *    segredo `BRANDING_ASSET_URL_SECRET` (a rota de assets aceita a
 *    assinatura válida mesmo sem sessão — é o link personalizado);
 *  - resposta `Cache-Control: no-store`.
 */
import { Hono } from "hono";
import type { AppEnv } from "../types";
import {
  PUBLIC_BRANDING_ASSET_TTL_SECONDS,
  brandingAssetSecret,
  loadBranding,
} from "../branding";
import { oneRow } from "../db";
import { ApiError, notFound } from "../errors";

const router = new Hono<AppEnv>();

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// Limitador básico por isolado (best effort): barra varredura de slugs sem
// custo de escrita no D1. A borda da Cloudflare aplica proteção adicional.
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 60;
const rateHits = new Map<string, { count: number; resetAt: number }>();

function clientIp(c: { req: { header: (name: string) => string | undefined } }): string {
  const direct = c.req.header("cf-connecting-ip");
  if (direct) return direct;
  const forwarded = c.req.header("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || "unknown";
}

function isRateLimited(ip: string, now: number): boolean {
  if (rateHits.size > 5000) {
    for (const [key, entry] of rateHits) {
      if (entry.resetAt <= now) rateHits.delete(key);
    }
  }
  const entry = rateHits.get(ip);
  if (!entry || entry.resetAt <= now) {
    rateHits.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > RATE_MAX_REQUESTS;
}

router.get("/public", async (c) => {
  // Cache-Control: no-store explícito (a resposta é por slug e assinada).
  c.header("Cache-Control", "no-store");
  const now = Date.now();
  if (isRateLimited(clientIp(c), now)) {
    throw new ApiError(429, "TOO_MANY_REQUESTS", "Muitas consultas. Aguarde um instante.");
  }

  const slug = (new URL(c.req.url).searchParams.get("slug") ?? "").trim().toLowerCase();
  if (slug.length < 2 || slug.length > 40 || !SLUG_PATTERN.test(slug)) {
    throw notFound("Empresa não encontrada.");
  }

  const company = await oneRow<{ id: string; trade_name: string; status: string }>(
    c.env.DB,
    `SELECT id, trade_name, status FROM companies WHERE slug = ? AND status = 'active'`,
    [slug],
  );
  if (!company) throw notFound("Empresa não encontrada.");

  const branding = await loadBranding(c.env.DB, company.id, company.trade_name, {
    secret: brandingAssetSecret(c.env),
    ttlSeconds: PUBLIC_BRANDING_ASSET_TTL_SECONDS,
  });
  return c.json({
    slug,
    displayName: branding.displayName ?? company.trade_name,
    primaryColor: branding.primaryColor,
    logoLight: branding.logoLight,
    logoDark: branding.logoDark,
    loginBackground: branding.loginBackground,
    homeCover: branding.homeCover,
    homeCoverMobile: branding.homeCoverMobile,
  });
});

export default router;
