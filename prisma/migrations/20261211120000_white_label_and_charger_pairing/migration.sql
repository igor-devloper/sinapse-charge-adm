-- White-label por empresa, pareamento automático de carregadores, QR code e logs.
-- Migração aditiva: nada é removido; linhas existentes recebem valores via backfill.

-- CreateEnum
CREATE TYPE "ChargePointEventType" AS ENUM ('CONNECTED', 'DISCONNECTED', 'BOOT', 'PAIRED', 'STATUS', 'TRANSACTION_START', 'TRANSACTION_STOP', 'REMOTE_COMMAND', 'REJECTED', 'CONFIG', 'ERROR');

-- Company: identidade white-label
ALTER TABLE "Company"
  ADD COLUMN "slug" TEXT,
  ADD COLUMN "brandName" TEXT,
  ADD COLUMN "logoUrl" TEXT,
  ADD COLUMN "primaryColor" TEXT NOT NULL DEFAULT '#f5a800',
  ADD COLUMN "appUrl" TEXT,
  ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true;

-- Slug legível + sufixo do id para garantir unicidade nas linhas já existentes.
UPDATE "Company"
SET "slug" = COALESCE(NULLIF(trim(both '-' from regexp_replace(lower("name"), '[^a-z0-9]+', '-', 'g')), ''), 'empresa')
             || '-' || substr("id", length("id") - 3);

ALTER TABLE "Company" ALTER COLUMN "slug" SET NOT NULL;
CREATE UNIQUE INDEX "Company_slug_key" ON "Company"("slug");

-- ChargePoint: pareamento, QR e dados do hardware
ALTER TABLE "ChargePoint"
  ADD COLUMN "publicCode" TEXT,
  ADD COLUMN "pairingToken" TEXT,
  ADD COLUMN "pairedAt" TIMESTAMP(3),
  ADD COLUMN "lastConnectedAt" TIMESTAMP(3),
  ADD COLUMN "vendor" TEXT,
  ADD COLUMN "model" TEXT,
  ADD COLUMN "firmwareVersion" TEXT,
  ADD COLUMN "serialNumber" TEXT,
  ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "isPublic" BOOLEAN NOT NULL DEFAULT true;

-- Carregadores já cadastrados com ID manual contam como pareados.
UPDATE "ChargePoint"
SET "publicCode" = lpad((100000 + numbered.rn)::text, 6, '0'),
    "pairingToken" = replace(gen_random_uuid()::text, '-', ''),
    "pairedAt" = COALESCE("lastHeartbeatAt", "createdAt")
FROM (
  SELECT "id", row_number() OVER (ORDER BY "createdAt", "id") AS rn FROM "ChargePoint"
) AS numbered
WHERE "ChargePoint"."id" = numbered."id";

ALTER TABLE "ChargePoint" ALTER COLUMN "publicCode" SET NOT NULL;
ALTER TABLE "ChargePoint" ALTER COLUMN "pairingToken" SET NOT NULL;
CREATE UNIQUE INDEX "ChargePoint_publicCode_key" ON "ChargePoint"("publicCode");
CREATE UNIQUE INDEX "ChargePoint_pairingToken_key" ON "ChargePoint"("pairingToken");
CREATE INDEX "ChargePoint_companyId_createdAt_idx" ON "ChargePoint"("companyId", "createdAt");

-- Transaction: índices para os relatórios de consumo por período
CREATE INDEX "Transaction_connectorId_startTimestamp_idx" ON "Transaction"("connectorId", "startTimestamp");
CREATE INDEX "Transaction_startTimestamp_idx" ON "Transaction"("startTimestamp");

-- ChargePointEvent: log operacional
CREATE TABLE "ChargePointEvent" (
  "id" TEXT NOT NULL,
  "chargePointId" TEXT NOT NULL,
  "type" "ChargePointEventType" NOT NULL,
  "connectorId" INTEGER,
  "message" TEXT NOT NULL,
  "data" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ChargePointEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ChargePointEvent_chargePointId_createdAt_idx" ON "ChargePointEvent"("chargePointId", "createdAt");
CREATE INDEX "ChargePointEvent_createdAt_idx" ON "ChargePointEvent"("createdAt");

ALTER TABLE "ChargePointEvent"
  ADD CONSTRAINT "ChargePointEvent_chargePointId_fkey"
  FOREIGN KEY ("chargePointId") REFERENCES "ChargePoint"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- DiscoveredChargePoint: equipamentos que conectaram com ID ainda não vinculado
CREATE TABLE "DiscoveredChargePoint" (
  "id" TEXT NOT NULL,
  "chargeBoxId" TEXT NOT NULL,
  "vendor" TEXT,
  "model" TEXT,
  "serialNumber" TEXT,
  "firmwareVersion" TEXT,
  "remoteAddress" TEXT,
  "attempts" INTEGER NOT NULL DEFAULT 1,
  "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DiscoveredChargePoint_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DiscoveredChargePoint_chargeBoxId_key" ON "DiscoveredChargePoint"("chargeBoxId");
CREATE INDEX "DiscoveredChargePoint_lastSeenAt_idx" ON "DiscoveredChargePoint"("lastSeenAt");
