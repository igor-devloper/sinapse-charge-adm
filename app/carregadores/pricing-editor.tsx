"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export function PricingEditor({
  chargeBoxId,
  pricePerKwhCents,
  costPerKwhCents,
}: {
  chargeBoxId: string;
  pricePerKwhCents?: number;
  costPerKwhCents?: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const price = Number(String(form.get("price") || "").replace(",", "."));
    const cost = Number(String(form.get("cost") || "").replace(",", "."));
    if (
      !Number.isFinite(price) ||
      price <= 0 ||
      !Number.isFinite(cost) ||
      cost < 0
    ) {
      setError("Revise os valores informados.");
      return;
    }
    setLoading(true);
    setError("");
    const response = await fetch(
      `/api/carregadores/${encodeURIComponent(chargeBoxId)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pricePerKwhCents: Math.round(price * 100),
          costPerKwhCents: Math.round(cost * 100),
        }),
      },
    );
    const result = await response.json();
    setLoading(false);
    if (!response.ok) {
      setError(result.error || "Não foi possível salvar a tarifa.");
      return;
    }
    setOpen(false);
    router.refresh();
  }

  return (
    <div className="relative hidden sm:block">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="rounded-lg border border-slate-200 px-3 py-2 text-left text-[11px] font-bold text-slate-700 hover:border-cyan-500"
      >
        {pricePerKwhCents == null
          ? "Configurar"
          : `${new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(pricePerKwhCents / 100)}/kWh`}
      </button>
      {open ? (
        <form
          onSubmit={submit}
          className="absolute right-0 top-11 z-20 w-72 space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl"
        >
          <p className="font-display text-sm font-bold text-slate-950">
            Tarifa da estação
          </p>
          <label className="block text-[11px] font-bold text-slate-600">
            Preço ao motorista (R$/kWh)
            <input
              name="price"
              type="number"
              step="0.01"
              min="0.01"
              required
              defaultValue={
                pricePerKwhCents == null
                  ? ""
                  : (pricePerKwhCents / 100).toFixed(2)
              }
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
            />
          </label>
          <label className="block text-[11px] font-bold text-slate-600">
            Repasse à empresa (R$/kWh)
            <input
              name="cost"
              type="number"
              step="0.01"
              min="0"
              required
              defaultValue={
                costPerKwhCents == null
                  ? ""
                  : (costPerKwhCents / 100).toFixed(2)
              }
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
            />
          </label>
          {error ? <p className="text-xs text-red-600">{error}</p> : null}
          <button
            disabled={loading}
            className="w-full rounded-lg bg-slate-950 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
          >
            {loading ? "Salvando..." : "Salvar tarifa"}
          </button>
        </form>
      ) : null}
    </div>
  );
}
