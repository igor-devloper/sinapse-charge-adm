import { z } from "zod";

export const updatePricingSchema = z.object({
  pricePerKwhCents: z.number().int().positive("Informe o preço por kWh."),
  costPerKwhCents: z.number().int().min(0, "Informe um repasse válido."),
});

const optionalText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .transform((value) => value || null)
    .nullable()
    .optional();

const coordinate = (min: number, max: number, label: string) =>
  z.number({ error: `Informe uma ${label} válida.` }).min(min, `Informe uma ${label} válida.`).max(max, `Informe uma ${label} válida.`).nullable().optional();

export const CHARGE_BOX_ID_REGEX = /^[A-Za-z0-9._:-]{3,64}$/;

const chargerFields = {
  description: z.string().trim().min(2, "Dê um nome à estação.").max(120, "Nome muito longo (máx. 120)."),
  addressStreet: optionalText(160, "Endereço muito longo."),
  addressCity: optionalText(80, "Cidade muito longa."),
  addressState: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/, "Use a sigla do estado, ex.: SP.")
    .nullable()
    .optional()
    .or(z.literal("").transform(() => null)),
  latitude: coordinate(-90, 90, "latitude"),
  longitude: coordinate(-180, 180, "longitude"),
  isPublic: z.boolean().optional(),
};

const pricing = {
  pricePerKwhCents: z.number().int("Preço inválido.").min(1, "Informe o preço por kWh.").max(10_000, "Preço acima de R$ 100,00/kWh: confira o valor."),
  costPerKwhCents: z.number().int("Repasse inválido.").min(0, "Informe um repasse válido.").max(10_000, "Repasse inválido."),
};

const repasseNaoMaiorQuePreco = {
  message: "O repasse à empresa não pode ser maior que o preço cobrado do motorista.",
  path: ["costPerKwhCents"],
};

export const createChargerSchema = z
  .object({
    ...chargerFields,
    companyId: z.string().trim().min(1).optional(),
    // Opcional: o normal é o carregador se apresentar sozinho pelo link de pareamento.
    chargeBoxId: z.string().trim().regex(CHARGE_BOX_ID_REGEX, "Use 3 a 64 letras, números, ponto, traço ou dois-pontos.").optional(),
    connectorCount: z.number().int().min(1, "Informe ao menos 1 conector.").max(20, "No máximo 20 conectores.").default(1),
    ...pricing,
  })
  .refine((value) => value.costPerKwhCents <= value.pricePerKwhCents, repasseNaoMaiorQuePreco);

export const updateChargerSchema = z
  .object({
    description: chargerFields.description.optional(),
    addressStreet: chargerFields.addressStreet,
    addressCity: chargerFields.addressCity,
    addressState: chargerFields.addressState,
    latitude: chargerFields.latitude,
    longitude: chargerFields.longitude,
    isPublic: chargerFields.isPublic,
    isActive: z.boolean().optional(),
    chargeBoxId: z.string().trim().regex(CHARGE_BOX_ID_REGEX, "Use 3 a 64 letras, números, ponto, traço ou dois-pontos.").optional(),
    pricePerKwhCents: pricing.pricePerKwhCents.optional(),
    costPerKwhCents: pricing.costPerKwhCents.optional(),
  })
  .refine((value) => Object.values(value).some((entry) => entry !== undefined), { message: "Informe o que deseja alterar." })
  .refine(
    (value) => value.pricePerKwhCents === undefined || value.costPerKwhCents === undefined || value.costPerKwhCents <= value.pricePerKwhCents,
    repasseNaoMaiorQuePreco,
  );

export const adoptDiscoveredSchema = z.object({
  discoveredId: z.string().trim().min(1, "Selecione o equipamento detectado."),
});

export const eventsQuerySchema = z.object({
  type: z.string().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});
