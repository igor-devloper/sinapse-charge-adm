"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Building2, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { createCompanySchema } from "@/schemas/user.schema";
import { Field } from "../../ui/field";

export function CompanyRegistration() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const parsed = createCompanySchema.safeParse(Object.fromEntries(new FormData(form)));
    if (!parsed.success) return setError(parsed.error.issues[0]?.message || "Revise os dados.");
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/empresas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(parsed.data) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) return setError(result.error || "Não foi possível cadastrar.");
      toast.success("Empresa cadastrada. Agora defina a marca dela.");
      form.reset();
      setOpen(false);
      router.push(`/empresas/${result.id}`);
      router.refresh();
    } catch {
      setError("Sem conexão com o servidor.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button><Building2 aria-hidden /> Nova empresa</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Cadastrar empresa</DialogTitle>
          <DialogDescription>Cria a empresa cliente e o primeiro administrador. Logo, cor e link do app você define em seguida.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Field label="Razão social" htmlFor="c-name"><Input id="c-name" name="name" required autoComplete="off" /></Field>
          <Field label="CNPJ" htmlFor="c-cnpj"><Input id="c-cnpj" name="cnpj" inputMode="numeric" placeholder="00.000.000/0000-00" required autoComplete="off" /></Field>
          <p className="border-t pt-4 text-sm font-semibold">Administrador inicial</p>
          <Field label="Nome" htmlFor="c-admin-name"><Input id="c-admin-name" name="adminName" required autoComplete="off" /></Field>
          <Field label="E-mail" htmlFor="c-admin-email"><Input id="c-admin-email" name="adminEmail" type="email" required autoComplete="off" /></Field>
          <Field label="Telefone (opcional)" htmlFor="c-admin-phone"><Input id="c-admin-phone" name="adminPhone" type="tel" autoComplete="off" /></Field>
          <Field label="Senha provisória" htmlFor="c-admin-pass" hint="Mínimo de 8 caracteres."><Input id="c-admin-pass" name="adminPassword" type="password" required minLength={8} autoComplete="new-password" /></Field>
          <p role="alert" className="min-h-5 text-sm text-destructive">{error}</p>
          <Button type="submit" className="w-full" disabled={loading}>{loading && <Loader2 className="animate-spin" aria-hidden />} Cadastrar empresa</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
