/**
 * Marca pública por slug (Fase F4, release 0.26.0).
 *
 * Endpoint anônimo usado pela tela de login (`?empresa=<slug>`) antes da
 * sessão existir. Devolve SOMENTE dados de apresentação (allowlist abaixo):
 * nunca configurações, e-mails, usuários ou identificadores internos.
 * Slug inexistente ou empresa inativa respondem o mesmo 404 (anti-enumeração).
 */
import { Hono } from "hono";
import type { AppEnv } from "../types";
import { loadBranding } from "../branding";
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

  const branding = await loadBranding(c.env.DB, company.id, company.trade_name);
  return c.json({
    slug,
    displayName: branding.displayName ?? company.trade_name,
    primaryColor: branding.primaryColor,
    logoLight: branding.logoLight,
    logoDark: branding.logoDark,
    favicon: branding.favicon,
    loginBackground: branding.loginBackground,
    homeCover: branding.homeCover,
    homeCoverMobile: branding.homeCoverMobile,
  });
});

export default router;
