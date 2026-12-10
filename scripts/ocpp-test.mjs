// Teste manual de recarga, sem reserva de saldo (custo zero para a carteira).
// Uso: node scripts/ocpp-test.mjs check|status|start|stop <url-do-servico-ocpp> [chargeBoxId] [connectorId]
import { randomUUID } from "node:crypto";
import dotenv from "dotenv";
import pg from "pg";

// A segunda opção é o .env do checkout principal, quando rodado de um worktree.
dotenv.config({ path: [".env", "../../../.env"], quiet: true });

const [action, url, chargeBoxId = "0312209102324020486", connector = "1"] =
  process.argv.slice(2);
if (!["check", "status", "start", "stop"].includes(action) || !url) {
  console.error("Uso: node scripts/ocpp-test.mjs check|status|start|stop <url> [chargeBoxId] [connectorId]");
  process.exit(1);
}
const connectorId = Number(connector);

async function send(path, body) {
  const response = await fetch(`${url.replace(/\/$/, "")}/control/${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-internal-secret": process.env.OCPP_SERVICE_SECRET ?? "",
    },
    body: JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({}));
  console.log(`HTTP ${response.status}`, result);
  return { http: response.status, accepted: response.ok && result.status === "Accepted" };
}

if (action === "check") {
  // Corpo vazio: 400 = segredo certo, 401 = segredo errado. Nada chega ao carregador.
  const { http } = await send("remote-start", {});
  console.log(http === 400 ? "Segredo OK." : "Segredo NÃO confere com o do serviço.");
  process.exit(http === 400 ? 0 : 1);
}

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
try {
  const { rows: pending } = await db.query(
    `select t.id, t."ocppTransactionId" from "Transaction" t
       join "Connector" k on k.id = t."connectorId"
       join "ChargePoint" p on p.id = k."chargePointId"
      where p."chargeBoxId" = $1 and k."connectorId" = $2 and t."paymentStatus" = 'PENDING'
      order by t."createdAt" desc`,
    [chargeBoxId, connectorId],
  );

  const { rows: [connectorRow] } = await db.query(
    `select k.status, k."ocppStatus" from "Connector" k join "ChargePoint" p on p.id = k."chargePointId"
      where p."chargeBoxId" = $1 and k."connectorId" = $2`,
    [chargeBoxId, connectorId],
  );
  console.log("Conector:", connectorRow);

  if (action === "status") {
    // Já impresso acima.
  } else if (action === "stop") {
    const transactionId = pending.find((t) => t.ocppTransactionId)?.ocppTransactionId;
    if (!transactionId) throw new Error("Nenhuma recarga em andamento neste conector.");
    if (!(await send("remote-stop", { chargeBoxId, transactionId })).accepted) process.exitCode = 1;
  } else {
    if (pending.length) throw new Error("Já existe uma recarga pendente neste conector.");
    const { rows: [k] } = await db.query(
      `select k.id from "Connector" k join "ChargePoint" p on p.id = k."chargePointId"
        where p."chargeBoxId" = $1 and k."connectorId" = $2`,
      [chargeBoxId, connectorId],
    );
    const { rows: [user] } = await db.query(`select id from "User" where email = $1 or role = 'PLATFORM_ADMIN' order by (email = $1) desc limit 1`, [
      process.env.INITIAL_ADMIN_EMAIL?.trim().toLowerCase() ?? "",
    ]);
    if (!k || !user) throw new Error("Conector ou usuário admin não encontrado.");

    // A rota de encerramento exige que o usuário tenha carteira.
    await db.query(
      `insert into "Wallet" (id, "userId", "updatedAt") values ($1, $2, now()) on conflict ("userId") do nothing`,
      [randomUUID(), user.id],
    );
    // O serviço OCPP só aceita o StartTransaction se houver esta transação PENDING.
    const id = randomUUID();
    await db.query(
      `insert into "Transaction" (id, uuid, "connectorId", "userId", "paymentType", "startTimestamp", "reservedAmountCents")
       values ($1, $2, $3, $4, 'WALLET', now(), 0)`,
      [id, randomUUID(), k.id, user.id],
    );

    let started = null;
    try {
      const idTag = id.replaceAll("-", "").slice(0, 20);
      if ((await send("remote-start", { chargeBoxId, connectorId, idTag })).accepted) {
        console.log("Comando aceito. Aguardando o StartTransaction (até 90 s; plugue o cabo)...");
        for (let i = 0; i < 45 && !started; i++) {
          await new Promise((resolve) => setTimeout(resolve, 2000));
          const { rows: [t] } = await db.query(
            `select "ocppTransactionId" from "Transaction" where id = $1`, [id]);
          started = t?.ocppTransactionId ?? null;
        }
      }
    } finally {
      if (!started) {
        // Condicional: não cancela se a recarga começou neste meio-tempo.
        await db.query(
          `update "Transaction" set "paymentStatus" = 'CANCELLED' where id = $1 and "ocppTransactionId" is null`, [id]);
      }
    }
    console.log(started ? `Recarga iniciada! transactionId=${started}` : "A recarga não começou; transação cancelada.");
    if (!started) process.exitCode = 1;
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await db.end();
}
