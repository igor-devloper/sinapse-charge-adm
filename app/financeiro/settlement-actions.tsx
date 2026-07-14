"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export function SettlementCreator({
  companies,
}: {
  companies: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const payload = {
      ...data,
      periodStart: `${data.periodStart}T00:00:00-03:00`,
      periodEnd: `${data.periodEnd}T23:59:59.999-03:00`,
    };
    setLoading(true);
    setError("");
    const response = await fetch("/api/financeiro/settlements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const result = await response.json();
    setLoading(false);
    if (!response.ok) {
      setError(result.error || "Não foi possível consolidar o período.");
      return;
    }
    setOpen(false);
    router.refresh();
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white hover:bg-cyan-700"
      >
        Consolidar repasse
      </button>
      {open ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4"
          onMouseDown={(event) =>
            event.target === event.currentTarget && setOpen(false)
          }
        >
          <form
            onSubmit={submit}
            className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-bold text-cyan-700">Fechamento</p>
                <h2 className="mt-1 font-display text-xl font-bold text-slate-950">
                  Consolidar período
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-slate-400"
              >
                ✕
              </button>
            </div>
            <label className="block text-xs font-bold text-slate-700">
              Empresa
              <select
                name="companyId"
                required
                className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"
              >
                <option value="">Selecione</option>
                {companies.map((company) => (
                  <option key={company.id} value={company.id}>
                    {company.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs font-bold text-slate-700">
                Início
                <input
                  name="periodStart"
                  type="date"
                  required
                  className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"
                />
              </label>
              <label className="text-xs font-bold text-slate-700">
                Fim
                <input
                  name="periodEnd"
                  type="date"
                  required
                  className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"
                />
              </label>
            </div>
            <label className="block text-xs font-bold text-slate-700">
              Observações
              <textarea
                name="notes"
                maxLength={500}
                className="mt-2 min-h-20 w-full rounded-xl border border-slate-200 px-4 py-3"
              />
            </label>
            {error ? <p className="text-sm text-red-600">{error}</p> : null}
            <button
              disabled={loading}
              className="w-full rounded-xl bg-slate-950 px-4 py-3 text-sm font-bold text-white disabled:opacity-50"
            >
              {loading ? "Consolidando..." : "Criar período"}
            </button>
          </form>
        </div>
      ) : null}
    </>
  );
}

export function SettlementPaymentButton({ id }: { id: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  async function markPaid() {
    if (!window.confirm("Confirma que este repasse foi pago?")) return;
    setLoading(true);
    const response = await fetch(`/api/financeiro/settlements/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "PAID" }),
    });
    setLoading(false);
    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      window.alert(result.error || "Não foi possível baixar o repasse.");
      return;
    }
    router.refresh();
  }
  return (
    <button
      onClick={markPaid}
      disabled={loading}
      className="rounded-lg border border-emerald-200 px-3 py-2 text-xs font-bold text-emerald-700 disabled:opacity-50"
    >
      {loading ? "Salvando..." : "Marcar pago"}
    </button>
  );
}
