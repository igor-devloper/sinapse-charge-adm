CREATE TYPE "WalletEntryType" AS ENUM ('PIX_CREDIT', 'CHARGE_RESERVATION', 'CHARGE_DEBIT', 'RESERVATION_RELEASE', 'REFUND', 'ADMIN_ADJUSTMENT');
CREATE TYPE "CompanyFinancialEntryType" AS ENUM ('CHARGE_PAYABLE', 'REVERSAL', 'ADJUSTMENT');
CREATE TYPE "CompanySettlementStatus" AS ENUM ('PENDING', 'PAID', 'CANCELLED');

ALTER TABLE "MercadoPagoPayment"
ADD COLUMN "netAmountCents" INTEGER,
ADD COLUMN "providerFeeCents" INTEGER;

ALTER TABLE "Transaction"
ADD COLUMN "calculatedAmountCents" INTEGER,
ADD COLUMN "companyPayableCents" INTEGER,
ADD COLUMN "meterStartWh" INTEGER,
ADD COLUMN "platformMarginCents" INTEGER,
ADD COLUMN "reservationActive" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "reservedAmountCents" INTEGER,
ADD COLUMN "stopRequestedAt" TIMESTAMP(3);

ALTER TABLE "Wallet"
ADD COLUMN "reservedBalanceCents" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE "WalletEntry" (
    "id" TEXT NOT NULL,
    "walletId" TEXT NOT NULL,
    "type" "WalletEntryType" NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "reservedDeltaCents" INTEGER NOT NULL DEFAULT 0,
    "balanceAfterCents" INTEGER NOT NULL,
    "reservedAfterCents" INTEGER NOT NULL,
    "description" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "transactionId" TEXT,
    "mercadoPagoPaymentId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "WalletEntry_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CompanyFinancialEntry" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "transactionId" TEXT,
    "settlementId" TEXT,
    "type" "CompanyFinancialEntryType" NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "description" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CompanyFinancialEntry_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CompanySettlement" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "periodStart" TIMESTAMP(3) NOT NULL,
    "periodEnd" TIMESTAMP(3) NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "status" "CompanySettlementStatus" NOT NULL DEFAULT 'PENDING',
    "paidAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CompanySettlement_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "WalletEntry_idempotencyKey_key" ON "WalletEntry"("idempotencyKey");
CREATE UNIQUE INDEX "WalletEntry_mercadoPagoPaymentId_key" ON "WalletEntry"("mercadoPagoPaymentId");
CREATE INDEX "WalletEntry_walletId_createdAt_idx" ON "WalletEntry"("walletId", "createdAt");
CREATE INDEX "WalletEntry_transactionId_idx" ON "WalletEntry"("transactionId");
CREATE UNIQUE INDEX "CompanyFinancialEntry_transactionId_key" ON "CompanyFinancialEntry"("transactionId");
CREATE UNIQUE INDEX "CompanyFinancialEntry_idempotencyKey_key" ON "CompanyFinancialEntry"("idempotencyKey");
CREATE INDEX "CompanyFinancialEntry_companyId_createdAt_idx" ON "CompanyFinancialEntry"("companyId", "createdAt");
CREATE INDEX "CompanyFinancialEntry_settlementId_idx" ON "CompanyFinancialEntry"("settlementId");
CREATE INDEX "CompanySettlement_companyId_status_idx" ON "CompanySettlement"("companyId", "status");
CREATE UNIQUE INDEX "CompanySettlement_companyId_periodStart_periodEnd_key" ON "CompanySettlement"("companyId", "periodStart", "periodEnd");

ALTER TABLE "WalletEntry" ADD CONSTRAINT "WalletEntry_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "Wallet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "WalletEntry" ADD CONSTRAINT "WalletEntry_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "Transaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "WalletEntry" ADD CONSTRAINT "WalletEntry_mercadoPagoPaymentId_fkey" FOREIGN KEY ("mercadoPagoPaymentId") REFERENCES "MercadoPagoPayment"("paymentId") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CompanyFinancialEntry" ADD CONSTRAINT "CompanyFinancialEntry_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CompanyFinancialEntry" ADD CONSTRAINT "CompanyFinancialEntry_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "Transaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CompanyFinancialEntry" ADD CONSTRAINT "CompanyFinancialEntry_settlementId_fkey" FOREIGN KEY ("settlementId") REFERENCES "CompanySettlement"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CompanySettlement" ADD CONSTRAINT "CompanySettlement_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
