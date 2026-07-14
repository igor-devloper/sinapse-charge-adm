import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth";
import { FormLayout } from "@/app/ui/form-layout";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/");

  return (
    <FormLayout
      eyebrow="Acesso à plataforma"
      title="Bem-vindo de volta"
      description="Entre com seus dados para gerenciar sua rede de recarga."
      showBack={false}
    >
      <LoginForm />
      <p className="mt-6 text-center text-xs leading-5 text-[#777168]">
        O acesso é liberado pelo administrador da sua empresa.
      </p>
    </FormLayout>
  );
}
