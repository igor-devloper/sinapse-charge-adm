"use client";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { createManagedUserSchema } from "@/schemas/user.schema";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export function UserRegistration({
  companies,
}: {
  companies: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const parsed = createManagedUserSchema.safeParse(
      Object.fromEntries(new FormData(form)),
    );
    if (!parsed.success)
      return setError(parsed.error.issues[0]?.message || "Revise os dados.");
    setLoading(true);
    const response = await fetch("/api/usuarios", {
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
          ＋ Novo usuário
        </button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Cadastrar usuário</DialogTitle>
          <DialogDescription>
            Crie um administrador e vincule-o a uma empresa cliente.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          {[
            ["name", "Nome", "text"],
            ["email", "E-mail", "email"],
            ["phone", "Telefone", "tel"],
            ["password", "Senha provisória", "password"],
          ].map(([name, label, type]) => (
            <label
              key={name}
              className="block text-xs font-bold text-slate-700"
            >
              {label}
              <input
                name={name}
                type={type}
                required={name !== "phone"}
                className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm"
              />
            </label>
          ))}
          <label className="block text-xs font-bold text-slate-700">
            Empresa
            <select
              name="companyId"
              required
              className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm"
            >
              <option value="">Selecione</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            disabled={loading}
            className="w-full rounded-xl bg-cyan-700 px-4 py-3 text-sm font-bold text-white disabled:opacity-50"
          >
            {loading ? "Cadastrando..." : "Cadastrar usuário"}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
