CREATE TABLE "MercadoPagoPayment" (
    "paymentId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "processedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MercadoPagoPayment_pkey" PRIMARY KEY ("paymentId")
);

CREATE INDEX "MercadoPagoPayment_userId_idx" ON "MercadoPagoPayment"("userId");
ALTER TABLE "MercadoPagoPayment" ADD CONSTRAINT "MercadoPagoPayment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
