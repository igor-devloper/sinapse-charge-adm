import { z } from "zod";

export const createCompanySchema = z.object({
  name: z.string().trim().min(2, "Informe o nome da empresa."),
  cnpj: z.string().transform((value) => value.replace(/\D/g, "")).pipe(z.string().length(14, "Informe um CNPJ válido.")),
  adminName: z.string().trim().min(2, "Informe o nome do administrador."),
  adminEmail: z.string().trim().toLowerCase().email("Informe um e-mail válido."),
  adminPhone: z.string().trim().optional(),
  adminPassword: z.string().min(8, "A senha deve ter pelo menos 8 caracteres."),
});

export type CreateCompanyInput = z.input<typeof createCompanySchema>;

export const createManagedUserSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome do usuário."),
  email: z.string().trim().toLowerCase().email("Informe um e-mail válido."),
  phone: z.string().trim().optional(),
  password: z.string().min(8, "A senha deve ter pelo menos 8 caracteres."),
  companyId: z.string().trim().optional(),
});

export const createDriverSchema = z.object({
  name: z.string().trim().min(2, "Informe seu nome completo."),
  email: z.string().trim().toLowerCase().email("Informe um e-mail válido."),
  phone: z.string().trim().min(8, "Informe seu telefone."),
  docNumber: z.string().transform((value) => value.replace(/\D/g, "")).pipe(z.string().length(11, "Informe um CPF válido.")),
  password: z.string().min(8, "A senha deve ter pelo menos 8 caracteres."),
  // App white-label: o cadastro nasce vinculado à empresa dona do app.
  companySlug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{3,48}$/, "Empresa inválida.").optional(),
});

export const deleteAccountSchema = z.object({
  password: z.string().min(1, "Informe sua senha para excluir a conta."),
  // O saldo restante não é reembolsado automaticamente: o app só envia true
  // depois de avisar o usuário que ele será perdido.
  acceptBalanceLoss: z.boolean().optional().default(false),
});

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2, "Informe seu nome completo.").max(120, "Nome muito longo.").optional(),
    phone: z.string().trim().min(8, "Informe um telefone válido.").max(20, "Telefone muito longo.").optional(),
  })
  .refine((value) => value.name !== undefined || value.phone !== undefined, {
    message: "Informe o que deseja alterar.",
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Informe sua senha atual."),
    newPassword: z.string().min(8, "A nova senha deve ter pelo menos 8 caracteres."),
  })
  .refine((value) => value.currentPassword !== value.newPassword, {
    message: "A nova senha deve ser diferente da atual.",
  });

const hexColor = z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, "Use uma cor no formato #RRGGBB.");
const optionalUrl = z
  .string()
  .trim()
  .max(500, "Link muito longo.")
  .refine((value) => !value || /^https?:\/\//i.test(value), "Use um link começando com https://")
  .transform((value) => value || null)
  .nullable()
  .optional();

export const companySlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use letras minúsculas, números e hifens.")
  .min(3, "O identificador precisa de ao menos 3 caracteres.")
  .max(48, "Identificador muito longo.");

export const updateCompanyBrandingSchema = z
  .object({
    name: z.string().trim().min(2, "Informe o nome da empresa.").max(120).optional(),
    slug: companySlugSchema.optional(),
    brandName: z.string().trim().max(60, "Nome de exibição muito longo.").transform((v) => v || null).nullable().optional(),
    logoUrl: optionalUrl,
    primaryColor: hexColor.optional(),
    appUrl: optionalUrl,
    isActive: z.boolean().optional(),
  })
  .refine((value) => Object.values(value).some((entry) => entry !== undefined), { message: "Informe o que deseja alterar." });
