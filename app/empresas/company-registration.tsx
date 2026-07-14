"use client";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { createCompanySchema } from "@/schemas/user.schema";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export function CompanyRegistration() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const parsed = createCompanySchema.safeParse(
      Object.fromEntries(new FormData(form)),
    );
    if (!parsed.success)
      return setError(parsed.error.issues[0]?.message || "Revise os dados.");
    setLoading(true);
    setError("");
    const response = await fetch("/api/empresas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(parsed.data),
    });
    const result = await response.json();
    setLoading(false);
    if (!response.ok) return setError(result.error);
    form.reset();
    setOpen(false);
    router.refresh();
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button className="rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white">
          ＋ Nova empresa
        </button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Cadastrar empresa</DialogTitle>
          <DialogDescription>
            Crie a empresa cliente e seu primeiro administrador.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <Field name="name" label="Razão social" />
          <Field name="cnpj" label="CNPJ" />
          <hr className="border-slate-100" />
          <h3 className="font-bold">Administrador inicial</h3>
          <Field name="adminName" label="Nome" />
          <Field name="adminEmail" label="E-mail" type="email" />
          <Field name="adminPhone" label="Telefone" required={false} />
          <Field
            name="adminPassword"
            label="Senha provisória"
            type="password"
          />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            disabled={loading}
            className="w-full rounded-xl bg-cyan-700 px-4 py-3 text-sm font-bold text-white disabled:opacity-50"
          >
            {loading ? "Cadastrando..." : "Cadastrar empresa"}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
function Field({
  name,
  label,
  type = "text",
  required = true,
}: {
  name: string;
  label: string;
  type?: string;
  required?: boolean;
}) {
  return (
    <label className="block text-xs font-bold text-slate-700">
      {label}
      <input
        name={name}
        type={type}
        required={required}
        className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm focus:border-cyan-500 focus:outline-none"
      />
    </label>
  );
}
