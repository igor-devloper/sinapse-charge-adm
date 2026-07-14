# AGENTS.md — Contexto persistente · Sinapse Charge

> Leia este arquivo inteiro antes de executar qualquer tarefa de
> `TASKS.md`. Ele existe pra você não precisar reexplicar o projeto a
> cada prompt. Reflete o estado real do repo em 14/07/2026 (09:55) — se
> algo aqui não bater com o código, o código manda; avise antes de
> seguir.

## 0. Status atual (não repetir trabalho)

Duas tarefas já podem estar em andamento fora deste backlog (vistas no
painel do Codex ao lado do editor):

- **"Migrar checkout para transparente"** — pode já cobrir parte ou
  todo o T6 (webhook Mercado Pago) e o T8 (associar cartão) deste
  arquivo. **Antes de rodar T6 ou T8, confira o estado atual de
  `app/api/webhooks/mercadopago/` e `app/api/cards/` — se já existirem,
  ajuste em vez de recriar.**
- **"Update home and dashboard UI"** — pode já cobrir o T5 (tirar o
  dado mockado `stations` de `app/page.tsx`). **Confira `app/page.tsx`
  antes de rodar T5.**

Se qualquer uma já estiver concluída, pule a tarefa correspondente e
siga pra próxima.

---

## 1. O que é o projeto

**Sinapse Charge** é uma plataforma white-label (produto da empresa
Criativa) de gestão de eletropostos (carregadores de veículo elétrico),
vendida para empresas clientes que possuem seus próprios carregadores.

Fluxo de uso pensado para o motorista final:

1. Motorista chega no eletroposto e vê um QR code no equipamento.
2. QR code leva pro app — se ele ainda não tem conta, se cadastra ali.
3. No app, o motorista escolhe uma forma de pagamento:
   - **Carteira (PIX):** adiciona crédito via PIX. Só consegue iniciar
     a recarga até o limite do crédito disponível.
   - **Cartão:** cadastra um cartão via Checkout Transparente do
     Mercado Pago. A cobrança **só acontece depois que a recarga
     termina** (pós-pago, baseado no consumo real em kWh).
4. O app envia o comando de início; o servidor traduz isso num comando
   OCPP (`RemoteStartTransaction`) pro carregador físico.
5. Ao final (`StopTransaction` disparado pelo próprio carregador), o
   servidor calcula o custo pelo `PricingProfile` e:
   - debita da carteira, ou
   - captura o valor no cartão salvo.

---

## 2. Papéis de usuário (multi-tenant)

| Papel | `companyId` | O que gerencia |
|---|---|---|
| `PLATFORM_ADMIN` | `null` | Time da Criativa. Gerencia a plataforma inteira, todas as empresas clientes. |
| `COMPANY_ADMIN` | obrigatório | Empresa cliente. Gerencia só os carregadores, preços e financeiro da própria empresa. |
| `DRIVER` | `null` | Motorista final. Só enxerga carteira, cartão e histórico de recargas próprias. |

Toda query de recurso ligado a uma empresa (carregadores, transações,
relatórios financeiros, usuários) precisa ser filtrada por `companyId`
— exceto quando quem está logado é `PLATFORM_ADMIN`, que enxerga tudo.

---

## 3. Repositórios

O projeto é dividido em **três repositórios**:

1. **`sinapse-charge`** (este repo, monorepo principal — o nome no VS
   Code e o nome real do projeto; nas primeiras conversas foi chamado
   de `eletropostos-server`, não usar mais esse nome)
   Next.js — serve tanto o painel admin (web) quanto as API routes que
   o app React Native consome. Contém Prisma + NeonDB + autenticação
   por sessão própria (ver seção 5).
2. **`ocpp-central-system`** (repo separado, deploy na Railway)
   Servidor WebSocket que fala o protocolo OCPP 1.6 diretamente com os
   carregadores físicos. Recebe comandos internos via HTTP
   (`/control/remote-start`, `/control/remote-stop`) protegidos por
   header `x-internal-secret` == `OCPP_SERVICE_SECRET`.
3. **`sinapse-charge-app`** (repo novo, ainda não criado — ver T12)
   App mobile React Native + TypeScript, consumindo as API routes do
   repo principal.

A comunicação entre o repo principal e `ocpp-central-system` é sempre
via HTTP interno (o Next nunca fala OCPP diretamente com o carregador).

`[AJUSTAR]` O `ocpp-central-system` ainda usa um `chargePointRegistry.ts`
em memória como placeholder. O plano é ele passar a acessar o mesmo
banco Neon via Prisma, com o mesmo `schema.prisma` (copiado por
enquanto; candidato a virar pacote compartilhado depois).

---

## 4. Stack

- **Next.js** (App Router) — painel admin + API routes
- **TypeScript** em todo o projeto (server, painel, app)
- **Prisma ORM** — `generator client` com `provider = "prisma-client"`,
  output em `app/generated/prisma` (não é o client default do Prisma —
  atenção ao import path nas tarefas)
- **NeonDB** — Postgres serverless (`DATABASE_URL` no `.env`, pooler
  `sa-east-1`)
- **Zod** — validação de entrada em toda rota de API e formulário
- **React Native + TypeScript** — app mobile (iOS/Android), repo à parte
- **Tailwind CSS** — o painel já nasceu em Tailwind. **Não existe mais
  migração de CSS Modules pendente** (isso estava numa versão anterior
  do backlog e já foi feito/descartado — não recriar essa tarefa).
- **Mercado Pago (Checkout Transparente)** — pagamentos (PIX + cartão)
- **OCPP 1.6** sobre WebSocket, servidor rodando na Railway

---

## 5. Autenticação — já implementada (sessão própria, não é NextAuth/Clerk)

Sessão própria, baseada em token opaco com hash salvo no banco:

- Modelo `AuthSession` no schema: `tokenHash` (PK), `userId`,
  `expiresAt`, `createdAt`. Índices em `userId` e `expiresAt`.
- `lib/password.ts` — hashing de senha (`passwordHash` no `User`).
- `lib/auth-constants.ts` — constantes (nome do cookie, duração da
  sessão etc.).
- `lib/auth.ts` — helpers de sessão. Já existe `requireUser()`, usado
  em Server Components (ex.: `app/page.tsx` chama
  `const user = await requireUser()` e redireciona/lança se não houver
  sessão válida).
- Rotas `app/api/auth/login/route.ts` e `app/api/auth/logout/route.ts`
  já implementadas e funcionando.
- `lib/db.ts` — client Prisma singleton.
- Existe uma pasta `scripts/` na raiz — provavelmente contém o seed do
  admin inicial (o `.env` tem `INITIAL_ADMIN_NAME`,
  `INITIAL_ADMIN_EMAIL`, `INITIAL_ADMIN_PASSWORD`). Confirmar antes de
  presumir o que o script faz.

**O que ainda falta:** os helpers de sessão existem, mas as rotas de
recurso (`charge-points`, `companies`, `users`) ainda não os usam pra
checar `role`/`companyId`. Ou seja, o trabalho que falta é de
**integração**, não de implementação — ver T1 em `TASKS.md`.

Pra rotas de API (Route Handlers, não Server Components), criar/usar
uma variante de `requireUser()` que leia o cookie da `Request` em vez
de depender de contexto de Server Component — confirmar se `lib/auth.ts`
já expõe isso ou se precisa de uma segunda função.

---

## 6. Integrações externas

### OCPP (via `ocpp-central-system`, Railway)

- Cliente HTTP já preparado no repo principal pra chamar
  `POST {OCPP_SERVICE_URL}/control/remote-start` e `/remote-stop`.
- `ocpp-central-system` mantém `activeConnections` (mapa de conexões
  WebSocket ativas por `chargeBoxId`) em `server.ts`.
- Ciclo esperado de mensagens do carregador: `BootNotification` →
  `Authorize` → `StartTransaction` → `MeterValues` (periódicas) →
  `StopTransaction`.
- Ao receber `StopTransaction`, o `ocpp-central-system` chama de volta
  `POST {NEXT_SERVER_URL}/api/transactions/stop` no repo principal pra
  fechar a cobrança.

### Mercado Pago (Checkout Transparente)

- SDK npm `mercadopago` v2 (`MercadoPagoConfig` + `Payment`).
  `[VERIFICAR]` — há uma tarefa "Migrar checkout para transparente" já
  em andamento fora deste backlog; confirmar o que já foi feito antes
  de tocar em T6/T8.
- **PIX (top-up de carteira):** gera cobrança, app mostra QR code,
  confirmação chega via **webhook** (nunca confiar só no que o client
  informa — sempre buscar o pagamento pelo `id` via `mpPayment.get`
  antes de creditar).
- **Cartão (cobrança pós-recarga):** `cardToken` gerado no client
  (React Native) é enviado pro servidor, que associa ao `customer` do
  Mercado Pago (nunca recebe/loga número de cartão completo). A
  captura de fato só acontece no fechamento da transação.

---

## 7. Convenções de dados (não quebrar isso em nenhuma tarefa)

- **Dinheiro sempre em centavos, tipo `Int`** (`amountCents`,
  `balanceCents`, `costCents`, `incomeCents` etc.). Nunca `Float`.
- **Energia sempre em Wh, tipo `Int`** (`energyWh`), nunca `kWh` em
  `Float`.
- Nomes de campo em inglês (`camelCase`), textos de interface em
  português.

### Modelos do `schema.prisma` (atual)

- `Company` — empresa cliente (`name`, `cnpj` único)
- `User` — `role` (`PLATFORM_ADMIN` / `COMPANY_ADMIN` / `DRIVER`),
  `companyId` opcional, `phone`, `docNumber`/`docType` (CPF),
  `passwordHash`
- `AuthSession` — sessão de login (ver seção 5)
- `Wallet` — carteira do motorista, `balanceCents`
- `Card` — cartão tokenizado via Mercado Pago (`mercadoPagoCustomerId`,
  `mercadoPagoCardId`, `lastFourDigits`, `brand`)
- `RfidTag` — tag física opcional de identificação no carregador
- `ChargePoint` — o eletroposto físico, pertence a uma `Company`;
  `chargeBoxId` (mesmo ID usado na URL de conexão OCPP),
  `isRegistered` (controla Accepted/Rejected no `BootNotification`),
  `lastHeartbeatAt` (status Online/Offline na UI)
- `Connector` — conector dentro de um `ChargePoint`; `status`
  (`ConnectorStatus`: `AVAILABLE`, `OCCUPIED`, `UNAVAILABLE`, `FAULTED`
  — mapeado a partir dos status nativos do OCPP 1.6)
- `PricingProfile` — `pricePerKwhCents` (cobrado do usuário) e
  `costPerKwhCents` (custo pra plataforma), por `ChargePoint`
- `Transaction` — uma sessão de recarga; `ocppTransactionId`,
  `paymentType` (`WALLET`/`CARD`), `paymentStatus` (`PENDING` →
  `APPROVED`/`CANCELLED`/`REFUNDED`), `energyWh`, `costCents`,
  `incomeCents`

---

## 8. Identidade visual (painel admin) — como está implementado

- Fundo branco/slate-50, cards brancos com sombra suave
  (`shadow-[0_12px_40px_rgba(15,23,42,.04)]`)
- Texto principal `slate-950`, texto secundário `slate-500`
- Acento **ciano** (`cyan-600`/`cyan-700`) pra ações e destaques
- Status: `emerald` = disponível/sucesso, `amber` = em uso/atenção
- Tipografia: `font-display` (Sora) pros títulos, corpo em Inter
- Ícones via componente `<Icon>` próprio (`app/ui`), não é Tabler nem
  Lucide direto
- Estrutura de layout: componente `<AppShell active="..." user={user}>`
  centraliza header/nav/user — toda tela nova deve usar esse shell

---

## 9. Estrutura de pastas (repo principal)

```
app/
  actions/            # server actions
  api/
    auth/login/       # ✅ implementado
    auth/logout/      # ✅ implementado
    carregadores/     # (charge-points) — rotas GET/POST existem, SEM checagem de sessão ainda
    empresas/         # (companies) — rotas GET/POST existem, SEM checagem de sessão ainda
  carregadores/        # layout pronto (Tailwind), SEM dado real ainda
  empresas/            # layout pronto (Tailwind), SEM dado real ainda
  usuarios/            # layout pronto (Tailwind), SEM dado real ainda
  generated/prisma/    # client Prisma gerado (não editar à mão)
  login/                # ✅ tela de login implementada
  ui/                  # componentes compartilhados (AppShell, Icon...)
  layout.tsx
  page.tsx             # home/dashboard — já em Tailwind + AppShell, mas com dado MOCKADO (array `stations`)
lib/
  auth-constants.ts
  auth.ts
  db.ts
  password.ts
prisma/
  migrations/           # init_db, add_auth_sessions
  schema.prisma
scripts/                 # provável seed de admin inicial (ver INITIAL_ADMIN_* no .env) — confirmar antes de assumir
```

**Importante:** `carregadores`, `empresas` e `usuarios` são só layout —
nenhuma delas lê ou grava no banco ainda. A home (`app/page.tsx`) já
usa `requireUser()` e o `AppShell` de verdade, mas o conteúdo (`stations`,
métricas) ainda é mockado.

Existe também um `CLAUDE.md` na raiz do repo — pode conter instruções
específicas pra sessões do Claude Code; não conflitar com este arquivo,
e se houver divergência, perguntar antes de sobrescrever um dos dois.

---

## 10. Pendências conhecidas

1. Rotas de API de recurso ainda não checam sessão/role/companyId —
   ver T1.
2. Telas `carregadores`, `empresas` e `usuarios` sem ligação com banco
   — ver T2, T3, T4.
3. Home/dashboard com dado mockado — ver T5 (`[VERIFICAR]` se a tarefa
   externa "Update home and dashboard UI" já resolveu isso).
4. Checkout transparente (webhook PIX + associar cartão) — ver T6 e T8
   (`[VERIFICAR]` se a tarefa externa "Migrar checkout para
   transparente" já resolveu isso, total ou parcialmente).
5. Heartbeat/status do conector ainda não persiste no banco a partir
   do `ocpp-central-system` (placeholder em memória) — ver T10/T11.
6. Endpoint `/control/remote-start` ainda falta no
   `ocpp-central-system` — ver T11.

---

## 11. Como trabalhar com `TASKS.md`

- Cada item é independente — resolva um de cada vez, sem antecipar os
  seguintes.
- Antes de T6 e T8, confira o estado atual do código (ver seção 0) —
  pode já estar parcialmente feito por outra sessão do Codex.
- T9/T10/T11 (repo `ocpp-central-system`) podem rodar em paralelo às
  tarefas do repo principal.
- Nunca invente biblioteca, endpoint ou schema que não esteja descrito
  aqui — se faltar informação, pare e pergunte em vez de assumir.