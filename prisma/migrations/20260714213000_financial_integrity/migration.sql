DROP INDEX "CompanySettlement_companyId_periodStart_periodEnd_key";

ALTER TABLE "Wallet"
ADD CONSTRAINT "Wallet_balance_nonnegative" CHECK ("balanceCents" >= 0),
ADD CONSTRAINT "Wallet_reserved_nonnegative" CHECK ("reservedBalanceCents" >= 0),
ADD CONSTRAINT "Wallet_reserved_within_balance" CHECK ("reservedBalanceCents" <= "balanceCents");

ALTER TABLE "WalletEntry"
ADD CONSTRAINT "WalletEntry_balance_after_nonnegative" CHECK ("balanceAfterCents" >= 0),
ADD CONSTRAINT "WalletEntry_reserved_after_nonnegative" CHECK ("reservedAfterCents" >= 0),
ADD CONSTRAINT "WalletEntry_reserved_within_balance" CHECK ("reservedAfterCents" <= "balanceAfterCents");

INSERT INTO "WalletEntry" (
  "id",
  "walletId",
  "type",
  "amountCents",
  "reservedDeltaCents",
  "balanceAfterCents",
  "reservedAfterCents",
  "description",
  "idempotencyKey",
  "createdAt"
)
SELECT
  'opening-' || "id",
  "id",
  'ADMIN_ADJUSTMENT'::"WalletEntryType",
  "balanceCents",
  0,
  "balanceCents",
  "reservedBalanceCents",
  'Saldo anterior à implantação do extrato',
  'opening-balance:' || "id",
  "updatedAt"
FROM "Wallet"
WHERE "balanceCents" <> 0
  AND NOT EXISTS (
    SELECT 1 FROM "WalletEntry" entry WHERE entry."walletId" = "Wallet"."id"
  );
