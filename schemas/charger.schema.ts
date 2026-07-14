import { z } from "zod";

export const updatePricingSchema = z.object({
  pricePerKwhCents: z.number().int().positive("Informe o preço por kWh."),
  costPerKwhCents: z.number().int().min(0, "Informe um repasse válido."),
});
