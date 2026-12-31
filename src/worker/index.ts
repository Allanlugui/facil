/**
 * Facil — Plataforma de Gestão de Facilities.
 * Assinado por Allan Luiz Silveira Lima (ver SIGNATURE.json / docs/ASSINATURA.md).
 */
import { Hono } from "hono";
import type { AppEnv } from "./types";
import { BUILD_INFO } from "./build-info.generated";
import { getSessionToken, loadSession, resolveUser } from "./auth";
import { ApiError, errorBody } from "./errors";
import { nowIso } from "./util";
export { SupportRoom } from "./support-room";
import authRoutes from "./routes/auth";
import structureRoutes from "./routes/structure";
import userRoutes from "./routes/users";
import catalogRoutes from "./routes/catalog";
import stockRoutes from "./routes/stock";
import consumptionRoutes from "./routes/consumption";
import inventoryRoutes from "./routes/inventory";
import assetRoutes from "./routes/assets";
import legalRoutes from "./routes/legal";
import consentRoutes from "./routes/consents";
import dpoRoutes from "./routes/dpo";
import dsrRoutes from "./routes/dsr";
import secRoutes from "./routes/sec";
import incidentRoutes from "./routes/incident";
import ticketRoutes from "./routes/tickets";
import workOrderRoutes from "./routes/workorders";
import purchaseRoutes from "./routes/purchases";
import dashboardRoutes from "./routes/dashboard";
import reportRoutes from "./routes/reports";
import settingsRoutes from "./routes/settings";
import auditRoutes from "./routes/audit";
import attachmentRoutes from "./routes/attachments";
import notificationRoutes from "./routes/notifications";
import supportRoutes from "./routes/support";
import intakeRoutes from "./routes/intake";
import integrationRoutes from "./routes/integrations";
import controlRoutes from "./routes/control";
import documentRoutes from "./routes/documents";
import documentLibraryRoutes from "./routes/document-library";
import platformRoutes from "./routes/platform";
import brandingRoutes from "./routes/branding";
import {
  BRANDING_FILE_PATTERN,
  brandingAssetSecret,
  brandingMime,
  constantTimeEqual,
  signBrandingAsset,
  type BrandingImageFormat,
} from "./branding";
import { runOutboxConsumer } from "./outbox-consumer";

const app = new Hono<AppEnv>();

/**
 * APK público do app do técnico (instalação por link, sem Play Store nesta
 * fase): serve o objeto versionado do bucket de anexos, sem autenticação.
 * O arquivo é atualizado por `wrangler r2 object put` — nunca entra no git.
 */
app.get("/downloads/facil-tecnico.apk", async (c) => {
  const bucket = (c.env as { ATTACHMENTS?: R2Bucket }).ATTACHMENTS;
  const object = bucket ? await bucket.get("downloads/facil-tecnico.apk") : null;
  if (!object) return c.json({ error: { code: "NOT_FOUND", message: "APK ainda não publicado." } }, 404);
  return new Response(object.body, {
    headers: {
      "content-type": "application/vnd.android.package-archive",
      "content-length": String(object.size),
      "content-disposition": 'attachment; filename="facil-tecnico.apk"',
      "cache-control": "public, max-age=300",
    },
  });
});

// Normaliza barras finais em rotas de API: `/api/tickets/` e `/api/tickets`
// respondem igual. Sem isso, um cliente que envia barra final recebe 404 e
// interpreta como "rota inexistente" em vez de erro de formato.
app.use("*", async (c, next) => {
  const url = new URL(c.req.url);
  if (url.pathname.length > 1 && url.pathname.endsWith("/")) {
    url.pathname = url.pathname.replace(/\/+$/, "");
    return app.fetch(new Request(url.toString(), c.req.raw), c.env, c.executionCtx);
  }
  await next();
});

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "img-src 'self' data: blob:",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "script-src 'self'",
  "connect-src 'self'",
  "form-action 'self'",
  "manifest-src 'self'",
  "worker-src 'self'",
].join("; ");

app.use("*", async (c, next) => {
  c.set("requestId", crypto.randomUUID());
  // Definidos antes do handler: assim também cobrem respostas de erro.
  c.header("Content-Security-Policy", CONTENT_SECURITY_POLICY);
  c.header("X-Content-Type-Options", "nosniff");
  c.header("X-Frame-Options", "DENY");
  c.header("Referrer-Policy", "no-referrer");
  c.header("Permissions-Policy", "camera=(self), microphone=(), geolocation=()");
  c.header("Cross-Origin-Opener-Policy", "same-origin");
  c.header("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  c.header("X-Request-Id", c.get("requestId"));
  if (c.req.path.startsWith("/api/")) {
    c.header("Cache-Control", "no-store");
  }
  // Digital de cada deploy (D-39): release assinada em SIGNATURE.json.
  c.header("X-Facil-Release", BUILD_INFO.version);
  c.header("X-Facil-Signed-At", BUILD_INFO.signedAt);
  c.header("X-Facil-Tree-Sha256", BUILD_INFO.treeHash);
  c.header("X-Facil-Author", BUILD_INFO.author);
  await next();
});

/**
 * Defesa em profundidade contra CSRF: a API só aceita escrita de navegador
 * quando o `Origin` é o mesmo host da requisição (ou ausente, para clientes
 * HTTP e testes). SameSite=Lax sozinho não basta em `*.workers.dev`, porque
 * outro Worker no mesmo site pode disparar POSTs "same-site".
 */
app.use("/api/*", async (c, next) => {
  const method = c.req.method.toUpperCase();
  if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS") {
    const origin = c.req.header("origin");
    if (origin) {
      let originHost: string | null = null;
      try {
        originHost = new URL(origin).host;
      } catch {
        originHost = null;
      }
      if (!originHost || originHost !== new URL(c.req.url).host) {
        throw new ApiError(403, "ORIGIN_NOT_ALLOWED", "Origem da requisição não permitida.");
      }
    }
  }
  await next();
});

// Toda rota de API passa pelo carregamento de sessão. A autorização fina e
// aplicada por rota (requirePermission), nunca apenas no frontend.
app.use("/api/*", loadSession);

app.get("/api/health", (c) =>
  c.json({
    status: "ok",
    service: "facil",
    time: nowIso(),
    requestId: c.get("requestId"),
    release: {
      version: BUILD_INFO.version,
      author: BUILD_INFO.author,
      company: BUILD_INFO.company,
      signedAt: BUILD_INFO.signedAt,
      treeHash: BUILD_INFO.treeHash,
      keyFingerprint: BUILD_INFO.keyFingerprint,
    },
  }),
);

/**
 * Mídia de identidade visual por empresa (F4) — PROTEGIDA pela D-103
 * (release 0.33.1): nunca é anônima. A autorização acontece ANTES de
 * qualquer lookup no R2, por um dos dois caminhos:
 *  (a) URL assinada válida `?exp=<unix>&sig=<hex>`, com
 *      `sig = HMAC-SHA256(BRANDING_ASSET_URL_SECRET, "companyId/file/exp")`
 *      (comparação em tempo constante; expirada/adulterada -> 401) — usada no
 *      payload autenticado que o app mobile renderiza sem header de auth;
 *  (b) sessão válida (cookie web ou Bearer) cujo usuário pertence ao MESMO
 *      `companyId` -> 200; sessão de outro tenant/plataforma -> 404 (não
 *      confirma existência do asset nem do arquivo).
 * Sem nenhum dos dois -> 401. Cache `private` (nunca cache compartilhado).
 */
app.get("/branding-asset/:companyId/:file", async (c) => {
  const companyId = c.req.param("companyId");
  const file = c.req.param("file");
  const url = new URL(c.req.url);
  const expRaw = url.searchParams.get("exp");
  const sig = url.searchParams.get("sig");

  if (expRaw !== null || sig !== null) {
    // Caminho (a): URL assinada. Faltou pedaço, expirou ou assinatura não
    // confere -> 401 sem tocar no banco nem no bucket.
    const exp = Number(expRaw);
    const secret = brandingAssetSecret(c.env);
    if (
      !secret ||
      !sig ||
      !/^[0-9]{1,12}$/.test(expRaw ?? "") ||
      !Number.isInteger(exp) ||
      exp <= Math.floor(Date.now() / 1000)
    ) {
      return c.text("Unauthorized", 401);
    }
    const expected = await signBrandingAsset(secret, companyId, file, exp);
    if (!constantTimeEqual(expected, sig.toLowerCase())) {
      return c.text("Unauthorized", 401);
    }
  } else {
    // Caminho (b): sessão do próprio tenant (mesma resolução de requireAuth).
    const token = getSessionToken(c);
    const user = token ? await resolveUser(c.env.DB, token) : null;
    if (!user) return c.text("Unauthorized", 401);
    if (user.companyId !== companyId) return c.text("Not found", 404);
  }

  if (!/^[A-Za-z0-9_-]{1,64}$/.test(companyId) || !BRANDING_FILE_PATTERN.test(file)) {
    return c.text("Not found", 404);
  }
  const bucket = (c.env as { ATTACHMENTS?: R2Bucket }).ATTACHMENTS;
  const object = bucket ? await bucket.get(`t/${companyId}/branding/${file}`) : null;
  if (!object) return c.text("Not found", 404);
  const ext = file.slice(file.lastIndexOf(".") + 1) as BrandingImageFormat;
  return new Response(object.body, {
    headers: {
      "content-type": brandingMime(ext),
      "content-length": String(object.size),
      "cache-control": "private, max-age=31536000, immutable",
      etag: object.httpEtag,
    },
  });
});

app.route("/api/auth", authRoutes);
app.route("/api/structure", structureRoutes);
app.route("/api/users", userRoutes);
app.route("/api/catalog", catalogRoutes);
app.route("/api/stock", stockRoutes);
app.route("/api/consumption", consumptionRoutes);
app.route("/api/inventories", inventoryRoutes);
app.route("/api/assets", assetRoutes);
app.route("/api/legal", legalRoutes);
app.route("/api/consent", consentRoutes);
app.route("/api/dpo", dpoRoutes);
app.route("/api/dsr", dsrRoutes);
app.route("/api/sec", secRoutes);
app.route("/api/incident", incidentRoutes);
app.route("/api/tickets", ticketRoutes);
app.route("/api/workorders", workOrderRoutes);
app.route("/api/purchases", purchaseRoutes);
app.route("/api/dashboard", dashboardRoutes);
app.route("/api/reports", reportRoutes);
app.route("/api/settings", settingsRoutes);
app.route("/api/audit", auditRoutes);
app.route("/api/attachments", attachmentRoutes);
app.route("/api/notifications", notificationRoutes);
app.route("/api/support", supportRoutes);
app.route("/api/intake", intakeRoutes);
app.route("/api/integrations", integrationRoutes);
app.route("/api/control", controlRoutes);
app.route("/api/documents", documentRoutes);
app.route("/api/document-library", documentLibraryRoutes);
// Administracao da plataforma (D-84): so a conta de plataforma acessa.
app.route("/api/platform", platformRoutes);
// Marca pública por slug (login sem sessão, F4).
app.route("/api/branding", brandingRoutes);

app.notFound((c) => {
  if (c.req.path.startsWith("/api/")) {
    return c.json(errorBody("NOT_FOUND", `Rota não encontrada: ${c.req.path}`), 404);
  }
  return c.text("Not found", 404);
});

app.onError((err, c) => {
  if (err instanceof ApiError) {
    return c.json(errorBody(err.code, err.message, err.details), err.status as 400);
  }

  // Erros não previstos: registra no log do Worker (observability) e devolve
  // mensagem genérica, sem vazar SQL, stack trace ou detalhes internos.
  console.error(
    JSON.stringify({
      level: "error",
      requestId: c.get("requestId"),
      path: c.req.path,
      method: c.req.method,
      message: err instanceof Error ? err.message : String(err),
      stack: err instanceof Error ? err.stack : undefined,
    }),
  );
  return c.json(errorBody("INTERNAL_ERROR", "Erro interno ao processar a requisição."), 500);
});

export default {
  fetch: app.fetch,
  async scheduled(_event, env, _ctx) {
    // O unico gatilho configurado e `triggers.crons = ["*/5 * * * *"]` em
    // wrangler.jsonc; no Workers `event.cron` e a expressao cron, nunca o
    // rotulo antigo "outbox-consumer" (que fazia o cron nunca processar).
    // Qualquer disparo scheduled deste Worker consome o outbox; sem
    // TICKET_INTAKE_KEY/SERVICENOW_INSTANCE_URL o consumidor pula sozinho.
    await runOutboxConsumer(env as {
      DB: D1Database;
      TICKET_INTAKE_KEY?: string | null;
      SERVICENOW_INSTANCE_URL?: string | null;
    });
  },
} satisfies ExportedHandler<Env>;
