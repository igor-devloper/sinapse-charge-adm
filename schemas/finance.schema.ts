import { z } from "zod";

export const createSettlementSchema = z
  .object({
    companyId: z.string().trim().min(1, "Informe a empresa."),
    periodStart: z.coerce.date(),
    periodEnd: z.coerce.date(),
    notes: z.string().trim().max(500).optional(),
  })
  .refine((data) => data.periodEnd > data.periodStart, {
    message: "O fim do período deve ser posterior ao início.",
    path: ["periodEnd"],
  });

export const updateSettlementSchema = z.object({
  status: z.enum(["PAID", "CANCELLED"]),
  notes: z.string().trim().max(500).optional(),
});
