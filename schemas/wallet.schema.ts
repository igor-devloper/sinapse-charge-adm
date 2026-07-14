import { z } from "zod";

export const walletTopupSchema = z.object({
  amountCents: z.number().int().min(500, "O valor mínimo é R$ 5,00.").max(100_000, "O valor máximo é R$ 1.000,00."),
});

export const startTransactionSchema = z.object({
  chargeBoxId: z.string().trim().min(1, "Informe o carregador."),
  connectorId: z.number().int().positive("Informe um conector válido."),
  paymentType: z.enum(["WALLET", "CARD"]),
});

export const attachCardSchema = z.object({
  cardToken: z.string().trim().min(1, "Token do cartão obrigatório."),
});
