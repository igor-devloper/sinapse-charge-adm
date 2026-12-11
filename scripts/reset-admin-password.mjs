#!/usr/bin/env node
/**
 * Redefine a senha de um usuário existente (e, se quiser, corrige o e-mail dele).
 *
 * Por que existe: a senha INITIAL_ADMIN_PASSWORD do .env só vale quando a tabela de usuários
 * está vazia (primeiro acesso). Depois disso, mudar o .env não muda a senha de ninguém.
 *
 * Uso (PowerShell):
 *   $env:NEW_ADMIN_PASSWORD = "uma-senha-forte-com-10+-caracteres"
 *   node scripts/reset-admin-password.mjs --email admin@exemplo.com.br                               # só simula
 *   node scripts/reset-admin-password.mjs --email <atual> --new-email <correto> --apply              # aplica
 *
 * Segurança:
 *  - Sem --apply nada é gravado: o script só mostra o que faria.
 *  - A senha vem da variável NEW_ADMIN_PASSWORD, nunca de argumento (não fica no histórico).
 *  - Não imprime a URL do banco nem hashes.
 *  - Ao aplicar, encerra todas as sessões abertas do usuário.
 *  - Só altera um usuário que já existe; nunca cria nem apaga contas.
 */
import { createRequire } from "node:module";
import { randomBytes, scrypt as scryptCallback } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(resolve(root, "package.json"));
const scrypt = promisify(scryptCallback);

try {
  process.loadEnvFile(resolve(root, ".env"));
} catch {
  // Sem .env: segue com as variáveis já definidas no ambiente.
}

function argument(name) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function fail(message) {
  console.error(`Erro: ${message}`);
  process.exit(1);
}

const apply = process.argv.includes("--apply");
const email = argument("email")?.trim().toLowerCase();
const newEmail = argument("new-email")?.trim().toLowerCase();
const password = process.env.NEW_ADMIN_PASSWORD ?? "";

if (!email || !email.includes("@")) fail("informe --email com o e-mail como ele está hoje no banco.");
if (newEmail !== undefined && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) fail("--new-email não parece um e-mail válido.");
if (password.length < 10) fail("defina NEW_ADMIN_PASSWORD com pelo menos 10 caracteres.");
if (!process.env.DATABASE_URL) fail("DATABASE_URL não encontrada (.env ou ambiente).");

// Mesmo formato de lib/password.ts: scrypt$<salt hex>$<chave hex>.
async function hashPassword(value) {
  const salt = randomBytes(16);
  const key = await scrypt(value, salt, 64);
  return `scrypt$${salt.toString("hex")}$${key.toString("hex")}`;
}

const { Client } = require("pg");
const client = new Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
await client.connect();

try {
  const found = await client.query('SELECT id, email, name, role::text AS role FROM "User" WHERE lower(email) = $1', [email]);
  if (found.rowCount === 0) fail(`nenhum usuário com o e-mail ${email}. Nada foi alterado.`);
  const user = found.rows[0];

  if (newEmail && newEmail !== email) {
    const clash = await client.query('SELECT 1 FROM "User" WHERE lower(email) = $1', [newEmail]);
    if (clash.rowCount > 0) fail(`já existe outro usuário com o e-mail ${newEmail}. Nada foi alterado.`);
  }

  console.log(`Usuário: ${user.name} <${user.email}> (${user.role})`);
  console.log("Vai fazer:");
  console.log("  - trocar a senha");
  if (newEmail && newEmail !== email) console.log(`  - trocar o e-mail para ${newEmail}`);
  console.log("  - encerrar as sessões abertas dele");

  if (!apply) {
    console.log("\nSimulação: nada foi gravado. Rode de novo com --apply para aplicar.");
  } else {
    const passwordHash = await hashPassword(password);
    await client.query("BEGIN");
    try {
      await client.query('UPDATE "User" SET "passwordHash" = $1, email = COALESCE($2, email) WHERE id = $3', [passwordHash, newEmail ?? null, user.id]);
      const sessions = await client.query('DELETE FROM "AuthSession" WHERE "userId" = $1', [user.id]);
      await client.query("COMMIT");
      console.log(`\nPronto. Senha redefinida e ${sessions.rowCount} sessão(ões) encerrada(s).`);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  }
} finally {
  await client.end();
}
