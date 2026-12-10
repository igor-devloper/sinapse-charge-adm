import { z } from "zod";

export const walletTopupSchema = z.object({
  amountCents: z
    .number()
    .int()
    .min(500, "O valor mínimo é R$ 5,00.")
    .max(100_000, "O valor máximo é R$ 1.000,00."),
});

export const startTransactionSchema = z.object({
  chargeBoxId: z.string().trim().min(1, "Informe o carregador."),
  connectorId: z.number().int().positive("Informe um conector válido."),
  paymentType: z.enum(["WALLET", "CARD"]),
  limitCents: z
    .number()
    .int()
    .min(500, "O limite mínimo é R$ 5,00.")
    .max(100_000, "O limite máximo é R$ 1.000,00.")
    .optional(),
});

export const walletStatementQuerySchema = z.object({
  limit: z.coerce
    .number()
    .int("Limite inválido.")
    .min(1, "O limite mínimo é 1.")
    .max(100, "O limite máximo é 100.")
    .default(100),
  cursor: z.string().trim().min(1).optional(),
});

export const attachCardSchema = z.object({
  cardToken: z.string().trim().min(1, "Token do cartão obrigatório."),
});
