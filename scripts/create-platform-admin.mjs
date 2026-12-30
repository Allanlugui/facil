/**
 * Cria a conta de super-admin da plataforma (D-84, migration 0037).
 *
 * Fora de banda por design: nenhuma credencial de plataforma vive em migration
 * nem em seed versionado. A conta é criada apontando para a empresa
 * pseudo-tenant `cmp_platform` com o perfil `role_platform_admin` e
 * `is_platform_admin = 1`. Ela administra empresas em `/api/platform`, mas NÃO
 * acessa dados de empresa cliente (`requireAuth` nega por padrão).
 *
 * Uso:
 *   node scripts/create-platform-admin.mjs --email admin@exemplo.com --name "Admin Plataforma" [--password <senha>] [--remote]
 *
 * Sem `--password`, uma senha temporária forte é gerada e impressa UMA VEZ.
 * O primeiro acesso exige troca de senha (`must_change_password = 1`).
 * Sem `--remote`, opera no banco local do Wrangler (`--local`).
 */
import { execFileSync } from "node:child_process";
import { pbkdf2Sync, randomBytes, randomUUID } from "node:crypto";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";

const DATABASE = "facil-db";
const COMPANY_ID = "cmp_platform";
const ROLE_ID = "role_platform_admin";
const ITERATIONS = 100_000;
const MIN_PASSWORD_LENGTH = 15; // NIST SP 800-63B sem MFA.

const args = process.argv.slice(2);
function flag(name) {
  return args.includes(name);
}
function option(name) {
  const i = args.indexOf(name);
  if (i === -1) return null;
  const value = args[i + 1];
  if (!value || value.startsWith("--")) {
    console.error(`Valor ausente para ${name}.`);
    process.exit(1);
  }
  return value;
}

const email = (option("--email") ?? "").trim().toLowerCase();
const name = (option("--name") ?? "").trim();
const remote = flag("--remote");
const providedPassword = option("--password");

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error("Informe --email com um e-mail válido.");
  process.exit(1);
}
if (name.length < 2) {
  console.error("Informe --name com o nome do administrador da plataforma.");
  process.exit(1);
}

const password = providedPassword ?? `Pl-${randomBytes(18).toString("base64url")}`;
if (password.length < MIN_PASSWORD_LENGTH) {
  console.error(`A senha deve ter ao menos ${MIN_PASSWORD_LENGTH} caracteres (NIST SP 800-63B).`);
  process.exit(1);
}

const projectRoot = path.resolve(import.meta.dirname, "..");
const target = remote ? "--remote" : "--local";

/**
 * Entrypoint JS do Wrangler instalado (`bin` de `wrangler/package.json`).
 *
 * Chamamos `node <bin/wrangler.js>` direto, nunca `npx`/`npx.cmd`: no Windows
 * `npx` é um `.cmd` e o Node moderno recusa spawn de `.cmd` sem `shell: true`
 * (EINVAL) — o script quebrava no Windows por isso (D-87). Resolver o pacote
 * instalado evita também baixar o CLI do registry a cada execução.
 */
function resolveWranglerEntry() {
  const require = createRequire(import.meta.url);
  let packageJsonPath;
  try {
    packageJsonPath = require.resolve("wrangler/package.json");
  } catch {
    packageJsonPath = path.join(projectRoot, "node_modules", "wrangler", "package.json");
  }
  const pkg = JSON.parse(fs.readFileSync(packageJsonPath, "utf8"));
  const bin = pkg.bin;
  const entry =
    typeof bin === "string" ? bin : bin && typeof bin.wrangler === "string" ? bin.wrangler : "bin/wrangler.js";
  const entryPath = path.resolve(path.dirname(packageJsonPath), entry);
  if (!fs.existsSync(entryPath)) {
    throw new Error(`Entrypoint do Wrangler não encontrado em ${entryPath}. Rode "npm install" antes.`);
  }
  return entryPath;
}

const WRANGLER_ENTRY = resolveWranglerEntry();

/** Wrangler imprime JSON em UTF-16LE com BOM no Windows; decodifica os dois casos. */
function decodeOutput(buffer) {
  if (buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xfe) {
    return buffer.subarray(2).toString("utf16le");
  }
  const text = buffer.toString("utf8");
  return text.replace(/^\uFEFF/, "");
}

function runWrangler(wranglerArgs) {
  try {
    const out = execFileSync(process.execPath, [WRANGLER_ENTRY, ...wranglerArgs], {
      cwd: projectRoot,
      stdio: ["ignore", "pipe", "pipe"],
    });
    return decodeOutput(out);
  } catch (error) {
    const stderr = error.stderr ? decodeOutput(error.stderr) : "";
    const stdout = error.stdout ? decodeOutput(error.stdout) : "";
    throw new Error(`${stdout}\n${stderr}`.trim() || String(error));
  }
}

function queryRows(sql) {
  const raw = runWrangler(["d1", "execute", DATABASE, target, "--json", "--command", sql]);
  const start = raw.indexOf("[");
  const parsed = JSON.parse(start >= 0 ? raw.slice(start) : raw);
  return parsed[0]?.results ?? [];
}

function sqlString(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

// 1) Pré-condições: empresa de plataforma e perfil existem (migration 0037).
const platformCompany = queryRows(
  `SELECT id FROM companies WHERE id = ${sqlString(COMPANY_ID)}`,
);
if (platformCompany.length === 0) {
  console.error("Empresa cmp_platform ausente. Aplique a migration 0037 antes.");
  process.exit(1);
}
const platformRole = queryRows(`SELECT id FROM roles WHERE id = ${sqlString(ROLE_ID)}`);
if (platformRole.length === 0) {
  console.error("Perfil role_platform_admin ausente. Aplique a migration 0037 antes.");
  process.exit(1);
}

// 2) E-mail é único globalmente (Fase 1 do SaaS).
const existing = queryRows(`SELECT id FROM users WHERE email = ${sqlString(email)}`);
if (existing.length > 0) {
  console.error(`Já existe usuário com o e-mail ${email}. Nada foi alterado.`);
  process.exit(1);
}

// 3) Hash PBKDF2-SHA256 no mesmo formato de src/worker/util.ts.
const salt = randomBytes(16);
const hash = pbkdf2Sync(password, salt, ITERATIONS, 32, "sha256");
const userId = `usr_${randomUUID()}`;
const ts = new Date().toISOString();

const sql = `
INSERT INTO users
  (id, company_id, name, email, password_hash, password_salt, password_iterations,
   role_id, unit_id, department_id, is_active, must_change_password, is_platform_admin,
   created_at, updated_at)
VALUES
  (${sqlString(userId)}, ${sqlString(COMPANY_ID)}, ${sqlString(name)}, ${sqlString(email)},
   ${sqlString(hash.toString("base64"))}, ${sqlString(salt.toString("base64"))}, ${ITERATIONS},
   ${sqlString(ROLE_ID)}, NULL, NULL, 1, 1, 1,
   ${sqlString(ts)}, ${sqlString(ts)});
`;

const tempFile = path.join(os.tmpdir(), `facil-platform-admin-${Date.now()}.sql`);
fs.writeFileSync(tempFile, sql, "utf8");
try {
  runWrangler(["d1", "execute", DATABASE, target, "--file", tempFile]);
} finally {
  fs.rmSync(tempFile, { force: true });
}

// 4) Verificação pós-insert.
const created = queryRows(
  `SELECT id, email, is_platform_admin, must_change_password FROM users WHERE id = ${sqlString(userId)}`,
);
if (created.length !== 1 || Number(created[0].is_platform_admin) !== 1) {
  console.error("Falha ao confirmar a conta de plataforma após o insert.");
  process.exit(1);
}

console.log(`Conta de plataforma criada (${remote ? "remoto" : "local"}):`);
console.log(`  id:    ${userId}`);
console.log(`  email: ${email}`);
console.log(`  troca de senha obrigatória no primeiro acesso: sim`);
if (!providedPassword) {
  console.log(`  senha temporária (exibida UMA vez): ${password}`);
}
