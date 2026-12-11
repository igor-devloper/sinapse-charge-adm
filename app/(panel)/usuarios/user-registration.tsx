"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Loader2, UserPlus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { createManagedUserSchema } from "@/schemas/user.schema";
import { Field, nativeSelectClass } from "../../ui/field";

export function UserRegistration({ companies, defaultCompanyId }: { companies: { id: string; name: string }[]; defaultCompanyId: string | null }) {
  const router = useRouter();
  const lockedCompany = companies.find((company) => company.id === defaultCompanyId) ?? null;
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const parsed = createManagedUserSchema.safeParse(Object.fromEntries(new FormData(form)));
    if (!parsed.success) return setError(parsed.error.issues[0]?.message || "Revise os dados.");
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/usuarios", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(parsed.data) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) return setError(result.error || "Não foi possível cadastrar.");
      toast.success("Administrador cadastrado.");
      form.reset();
      setOpen(false);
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
        <Button><UserPlus aria-hidden /> Novo administrador</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Novo administrador</DialogTitle>
          <DialogDescription>Dá acesso ao painel da empresa escolhida. Peça para trocar a senha no primeiro acesso.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Field label="Nome" htmlFor="u-name"><Input id="u-name" name="name" required autoComplete="off" /></Field>
          <Field label="E-mail" htmlFor="u-email"><Input id="u-email" name="email" type="email" required autoComplete="off" /></Field>
          <Field label="Telefone (opcional)" htmlFor="u-phone"><Input id="u-phone" name="phone" type="tel" autoComplete="off" /></Field>
          <Field label="Senha provisória" htmlFor="u-password" hint="Mínimo de 8 caracteres."><Input id="u-password" name="password" type="password" required minLength={8} autoComplete="new-password" /></Field>
          {lockedCompany ? (
            // Dentro de uma empresa o administrador novo pertence a ela: não há o que escolher.
            <Field label="Empresa" htmlFor="u-company-locked">
              <Input id="u-company-locked" value={lockedCompany.name} readOnly disabled />
              <input type="hidden" name="companyId" value={lockedCompany.id} />
            </Field>
          ) : (
            <Field label="Empresa" htmlFor="u-company">
              <select id="u-company" name="companyId" required defaultValue="" className={nativeSelectClass}>
                <option value="" disabled>Selecione</option>
                {companies.map((company) => (<option key={company.id} value={company.id}>{company.name}</option>))}
              </select>
            </Field>
          )}
          <p role="alert" className="min-h-5 text-sm text-destructive">{error}</p>
          <Button type="submit" className="w-full" disabled={loading}>{loading && <Loader2 className="animate-spin" aria-hidden />} Cadastrar</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
