"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export function ChargerRegistration({
  companies,
}: {
  companies: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [ocppUrl, setOcppUrl] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const response = await fetch("/api/carregadores", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...data,
        connectorCount: Number(data.connectorCount),
      }),
    });
    const result = await response.json();
    setLoading(false);
    if (!response.ok) {
      setError(result.error || "Não foi possível cadastrar.");
      return;
    }
    setOcppUrl(result.ocppUrl);
    router.refresh();
  }

  function close() {
    setOpen(false);
    setOcppUrl("");
    setError("");
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white"
      >
        <span aria-hidden>＋</span> Novo carregador
      </button>
      {open && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/30"
          onMouseDown={(e) => e.target === e.currentTarget && close()}
        >
          <aside className="h-full w-full max-w-lg overflow-y-auto bg-white p-6 shadow-2xl sm:p-8">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-bold text-cyan-700">
                  Cadastro em 3 passos
                </p>
                <h2 className="mt-2 font-display text-2xl font-bold text-slate-950">
                  Novo carregador
                </h2>
              </div>
              <button
                onClick={close}
                className="rounded-lg p-2 text-slate-500"
                aria-label="Fechar"
              >
                ×
              </button>
            </div>
            <div className="my-8 grid grid-cols-3 gap-2">
              {["Identificação", "Local", "Conectar"].map((step, index) => (
                <div key={step}>
                  <div
                    className={`h-1 rounded ${index <= (ocppUrl ? 2 : 1) ? "bg-cyan-600" : "bg-slate-200"}`}
                  />
                  <p className="mt-2 text-[10px] font-bold text-slate-500">
                    {index + 1}. {step}
                  </p>
                </div>
              ))}
            </div>
            {ocppUrl ? (
              <div className="rounded-2xl bg-emerald-50 p-6">
                <h3 className="font-display text-xl font-bold text-emerald-900">
                  Carregador cadastrado!
                </h3>
                <p className="mt-2 text-sm text-emerald-800">
                  Configure esta URL no equipamento:
                </p>
                <code className="mt-4 block break-all rounded-xl bg-white p-4 text-xs text-slate-700">
                  {ocppUrl}
                </code>
                <button
                  onClick={close}
                  className="mt-6 w-full rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white"
                >
                  Concluir
                </button>
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-4">
                <Field name="description" label="Nome da estação" required />
                <label className="block text-xs font-bold text-slate-700">
                  Código OCPP do carregador
                  <input
                    name="chargeBoxId"
                    required
                    className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-cyan-500"
                  />
                  <span className="mt-2 block text-[11px] font-normal leading-relaxed text-slate-500">
                    É o código único que identifica o equipamento na plataforma.
                    Você o encontra na etiqueta, no manual ou no menu de
                    configuração do fabricante. Exemplo: CP-SP-001.
                  </span>
                </label>
                {companies.length > 0 && (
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
                )}
                <Field name="addressStreet" label="Endereço" />
                <div className="grid grid-cols-[1fr_100px] gap-3">
                  <Field name="addressCity" label="Cidade" />
                  <Field name="addressState" label="UF" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Field name="latitude" label="Latitude" type="number" />
                  <Field name="longitude" label="Longitude" type="number" />
                </div>
                <p className="text-[11px] leading-relaxed text-slate-500">
                  Coordenadas são opcionais, mas permitem exibir o carregador no
                  mapa do aplicativo. No Google Maps, toque no local para copiar
                  latitude e longitude.
                </p>
                <Field
                  name="connectorCount"
                  label="Quantidade de conectores"
                  type="number"
                  defaultValue="1"
                  required
                />
                <div className="grid grid-cols-2 gap-3">
                  <Field
                    name="pricePerKwh"
                    label="Preço ao motorista (R$/kWh)"
                    type="number"
                    defaultValue="2.20"
                    required
                  />
                  <Field
                    name="costPerKwh"
                    label="Repasse à empresa (R$/kWh)"
                    type="number"
                    defaultValue="0.90"
                    required
                  />
                </div>
                {error && <p className="text-sm text-red-600">{error}</p>}
                <button
                  disabled={loading}
                  className="w-full rounded-xl bg-slate-950 px-4 py-3 text-sm font-bold text-white disabled:opacity-50"
                >
                  {loading ? "Cadastrando..." : "Cadastrar carregador"}
                </button>
              </form>
            )}
          </aside>
        </div>
      )}
    </>
  );
}

function Field(props: {
  name: string;
  label: string;
  required?: boolean;
  type?: string;
  defaultValue?: string;
}) {
  return (
    <label className="block text-xs font-bold text-slate-700">
      {props.label}
      <input
        {...props}
        step={props.type === "number" ? "any" : undefined}
        className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-cyan-500"
      />
    </label>
  );
}
