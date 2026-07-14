# TASKS.md — Backlog de microtarefas

> Antes de cada tarefa: leia `AGENTS.md` (seção 0 primeiro — lista o
> que pode já estar feito). Cole **uma tarefa por vez** no Codex — elas
> foram escritas pra serem independentes entre si.
> Ordem sugerida: T1 → T2 → ... mas T9/T10/T11 (repo OCPP) podem rodar
> em paralelo com as do `sinapse-charge`, já que são repositórios
> diferentes.

---

## T1 — Plugar checagem de sessão/role nas rotas de recurso

**Repo:** `sinapse-charge`
**Contexto:** a autenticação em si já está pronta (`lib/auth.ts`,
`lib/auth-constants.ts`, `lib/password.ts`, rotas
`app/api/auth/login` e `/logout`, modelo `AuthSession`). O que falta é
usar isso nas rotas de recurso, que hoje não checam nada.
**Objetivo:**
- Criar em `lib/auth.ts` (ou um novo helper no mesmo arquivo) uma
  variante de `requireUser()` que leia o cookie de sessão a partir de
  um `Request`/`NextRequest`, pra usar em Route Handlers (não só em
  Server Components).
- `app/api/carregadores/route.ts` (`GET`/`POST`) e a rota de
  `[chargeBoxId]` (se existir): exigir sessão válida; `COMPANY_ADMIN`
  só acessa/lista recursos da própria `companyId`; `PLATFORM_ADMIN`
  acessa qualquer empresa.
- `app/api/empresas/route.ts`: exigir `PLATFORM_ADMIN`.
**Critério de aceite:** requisição sem sessão válida retorna 401;
`COMPANY_ADMIN` de uma empresa tentando acessar recurso de outra
empresa retorna 403.

---

## T2 — Ligar a tela `/carregadores` ao banco

**Repo:** `sinapse-charge`
**Contexto:** o layout já existe em Tailwind (tracker de 3 passos,
tabela com pulso de status, painel lateral de cadastro com os dois
estados form/sucesso) — **não precisa reescrever o CSS, só trocar dado
mockado por dado real.**
**Objetivo:** buscar a lista de `ChargePoint` da empresa do usuário
logado (via o helper do T1) e popular a tabela; o formulário do painel
lateral deve de fato criar o `ChargePoint` via
`app/api/carregadores/route.ts` (`POST`) e devolver a URL
`wss://.../ocpp/{chargeBoxId}` pra exibir ao usuário.
**Critério de aceite:** cadastrar um carregador pela UI cria a linha
no banco (Neon) e ela aparece na tabela sem reload manual da página.

---

## T3 — Tela `/empresas` (CRUD de empresas, visão PLATFORM_ADMIN)

**Repo:** `sinapse-charge`
**Contexto:** `app/api/empresas/route.ts` já existe (`GET`/`POST`). O
layout de `app/empresas/page.tsx` já existe em Tailwind, falta ligar
ao banco.
**Objetivo:** página acessível só por `PLATFORM_ADMIN`, listando
empresas (nome, CNPJ, nº de carregadores, nº de usuários — usar
`_count` no `GET /api/empresas`) com painel lateral de cadastro (nome,
CNPJ, dados do admin inicial). Formulário valida com
`createCompanySchema` (`schemas/user.schema.ts`) no client antes de
enviar.
**Critério de aceite:** cadastrar empresa pela UI cria `Company` +
`User` (`COMPANY_ADMIN`) no banco.

---

## T4 — Tela `/usuarios` (gestão de usuários por empresa)

**Repo:** `sinapse-charge`
**Contexto:** layout de `app/usuarios/page.tsx` já existe em Tailwind,
sem dado real. Não existe ainda rota de API pra isso — confirmar antes
de assumir que já existe.
**Objetivo:**
- Criar `app/api/usuarios/route.ts` (`GET`/`POST`) se não existir:
  `COMPANY_ADMIN` só lista/cria usuários (`DRIVER`) da própria empresa;
  `PLATFORM_ADMIN` lista/cria `COMPANY_ADMIN` de qualquer empresa.
- Ligar `app/usuarios/page.tsx` a essa rota: tabela (nome, email,
  papel, empresa) + painel lateral de cadastro.
**Critério de aceite:** `COMPANY_ADMIN` não consegue ver nem criar
usuário de outra empresa (checagem igual à do T1).

---

## T5 — Dashboard: tirar o dado mockado da home

**Repo:** `sinapse-charge`
**`[VERIFICAR ANTES]`** há uma tarefa "Update home and dashboard UI"
que pode já cobrir isso — confira `app/page.tsx` antes de rodar; se o
array `stations` e as métricas já vierem do banco, feche esta tarefa
sem alterações.
**Objetivo:** substituir o array `stations` fixo e as `metrics`
fixas em `app/page.tsx` por dados reais: contagem de `ChargePoint`
online/offline (via `lastHeartbeatAt`), total de recargas do dia,
energia fornecida (`SUM(energyWh)`), receita do mês
(`SUM(incomeCents)`), filtrado por `companyId` quando o usuário for
`COMPANY_ADMIN`.
**Critério de aceite:** os números da home mudam conforme os dados
reais no banco, não há mais array fixo no componente.

---

## T6 — Webhook do Mercado Pago (confirmar PIX e creditar carteira)

**Repo:** `sinapse-charge`
**`[VERIFICAR ANTES]`** há uma tarefa "Migrar checkout para
transparente" que pode já cobrir parte disso — confira se
`app/api/webhooks/mercadopago/` já existe antes de recriar.
**Objetivo:** Criar `app/api/webhooks/mercadopago/route.ts` (`POST`).
Recebe a notificação do Mercado Pago, busca o pagamento pelo `id`
recebido (via SDK, `mpPayment.get`), confere `status === "approved"`,
pega o `userId` de `payment.metadata`, e credita `amountCents`
correspondente na `Wallet` daquele usuário (`prisma.wallet.update`,
incrementando `balanceCents`).
**Critério de aceite:**
- Idempotente: se o mesmo `payment.id` for notificado 2x, credita só
  uma vez (adicionar campo pra guardar `mercadoPagoPaymentId`
  processado, ou tabela de log).
- Não confia em nada do body sem validar contra o que a API do Mercado
  Pago realmente retorna pra aquele `id` (nunca creditar só com base
  no payload do webhook, sempre confirmar buscando o pagamento).

---

## T7 — Fechar transação (`StopTransaction` → cobrança final)

**Repo:** `sinapse-charge`
**Objetivo:** Endpoint interno (`app/api/transactions/stop/route.ts`),
chamado pelo `ocpp-central-system` quando recebe `StopTransaction` do
carregador (protegido pelo mesmo `OCPP_SERVICE_SECRET`, só que no
sentido inverso). Recebe `ocppTransactionId`, `energyWh` final. Busca
a `Transaction` `PENDING` correspondente, calcula
`costCents`/`incomeCents` a partir do `PricingProfile` do
`ChargePoint`, marca `paymentStatus`:
- Se `paymentType === WALLET`: debita `incomeCents` da `Wallet` (se
  saldo ficar negativo, ainda assim fecha a transação, mas loga —
  regra de saldo insuficiente no fim é um caso de borda pra decidir
  depois).
- Se `paymentType === CARD`: chama o Mercado Pago pra capturar o valor
  no cartão salvo.
**Critério de aceite:** transação sai de `PENDING` pra `APPROVED` ou
`CANCELLED`, nunca fica presa em `PENDING`.

---

## T8 — Associar cartão (Checkout Transparente)

**Repo:** `sinapse-charge`
**`[VERIFICAR ANTES]`** mesma observação do T6 — confira se
`app/api/cards/` já existe antes de recriar.
**Objetivo:** `app/api/cards/route.ts` (`POST`), usando
`attachCardSchema` de `schemas/wallet.schema.ts`. Recebe `cardToken`
gerado pelo SDK do Mercado Pago no client (app React Native),
cria/recupera o `customer` do Mercado Pago pro `userId`, associa o
cartão, salva `mercadoPagoCustomerId`, `mercadoPagoCardId`,
`lastFourDigits`, `brand` na tabela `Card`.
**Critério de aceite:** nunca recebe nem loga número de cartão
completo — só o token.

---

## T9 — Repo OCPP: acesso direto à NeonDB via Prisma

**Repo:** `ocpp-central-system`
**Contexto:** hoje esse repo usa `chargePointRegistry.ts` (Map em
memória) como placeholder. Ver decisão de arquitetura no `AGENTS.md`
(seção "Repositórios").
**Objetivo:** Adicionar Prisma nesse repo apontando pra mesma
`DATABASE_URL` do `sinapse-charge` (mesmo `schema.prisma` — pode ser
copiado ou, melhor, extraído pra um pacote/repo compartilhado depois).
Substituir `isChargePointRegistered()` por uma query
`prisma.chargePoint.findUnique({ where: { chargeBoxId } })` checando
`isRegistered`.
**Critério de aceite:** `chargePointRegistry.ts` removido; teste manual
com `wscat` (ver `README.md` desse repo) continua funcionando, agora
lendo do banco de verdade.

---

## T10 — Repo OCPP: atualizar heartbeat e status do conector

**Repo:** `ocpp-central-system`
**Objetivo:** No handler de `Heartbeat`, além de responder, fazer
`prisma.chargePoint.update({ where: { chargeBoxId }, data: { lastHeartbeatAt: new Date() } })`.
No handler de `StatusNotification`, atualizar `Connector.status`
(mapear os status do OCPP 1.6 pro enum `ConnectorStatus` do schema —
conferir a tabela de status do spec OCPP 1.6, ex: `Available` →
`AVAILABLE`, `Charging`/`Preparing` → `OCCUPIED`, `Unavailable` →
`UNAVAILABLE`, `Faulted` → `FAULTED`).
**Critério de aceite:** depois de um `Heartbeat`, `lastHeartbeatAt` no
banco reflete o horário; a tela `/carregadores` do `sinapse-charge`
passa a mostrar "Online" corretamente.

---

## T11 — Repo OCPP: endpoints de controle + persistência de transação

**Repo:** `ocpp-central-system`
**Objetivo:**
- `POST /control/remote-start` e `POST /control/remote-stop`
  (protegidos por header `x-internal-secret` ==
  `OCPP_SERVICE_SECRET`), que traduzem a chamada HTTP numa mensagem
  CALL `RemoteStartTransaction` / `RemoteStopTransaction` pra conexão
  WebSocket certa (`activeConnections` já existe no `server.ts`).
- Handlers de `StartTransaction` e `MeterValues` gravando/atualizando a
  `Transaction` correspondente (via Prisma, depois de T9).
- Ao receber `StopTransaction`, chamar
  `POST {NEXT_SERVER_URL}/api/transactions/stop` (ver T7) com
  `ocppTransactionId` e `energyWh` final.
**Critério de aceite:** ciclo completo end-to-end testável com `wscat`
simulando o carregador: `BootNotification` → `Authorize` →
`StartTransaction` → `MeterValues` (algumas) → `StopTransaction`, e no
final a `Transaction` no banco está `APPROVED` com
`costCents`/`incomeCents` preenchidos.

---

## T12 — Scaffold do app React Native

**Repo:** novo (`sinapse-charge-app` ou nome de sua escolha)
**Objetivo:** Projeto React Native + TypeScript inicial com:
- Tela de login/cadastro (`DRIVER`, usando `createDriverSchema`).
- Tela "carregadores próximos" (lista simples por enquanto, sem mapa).
- Tela de carteira (saldo + botão "recarregar via PIX", consumindo
  `POST /api/wallet/topup` e exibindo o QR code retornado).
- Tela de recarga ativa (chama `POST /api/transactions/start`, mostra
  status/consumo).
**Critério de aceite:** roda em Expo Go ou emulador, consumindo a API
do `sinapse-charge` local (`http://localhost:3000`).