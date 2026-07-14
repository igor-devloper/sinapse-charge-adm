"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { inputClass, labelClass } from "@/app/ui/form-styles";

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;

    const formData = new FormData(event.currentTarget);

    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: formData.get("email"),
          password: formData.get("password"),
          keepConnected: formData.get("keepConnected") === "on",
        }),
      });
      const data = (await response.json().catch(() => null)) as
        | { error?: string }
        | null;

      if (!response.ok) {
        throw new Error(data?.error || "Não foi possível entrar agora.");
      }

      router.replace("/");
      router.refresh();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível entrar agora. Tente novamente.",
      );
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-[#e7e1d7] bg-white p-6 shadow-[0_24px_70px_rgba(43,41,38,.10)] sm:p-8"
    >
      <label className={labelClass} htmlFor="email">
        E-mail corporativo
      </label>
      <input id="email" name="email" className={inputClass} type="email" autoComplete="email" placeholder="voce@empresa.com.br" required />

      <div className="mt-5">
        <div className="flex justify-between gap-4">
          <label className={labelClass} htmlFor="password">Senha</label>
          <span className="text-xs font-semibold text-[#8b5b05]">Acesso seguro</span>
        </div>
        <input id="password" name="password" className={inputClass} type="password" autoComplete="current-password" placeholder="••••••••" required />
      </div>

      <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3 text-sm text-[#605b52]">
        <input type="checkbox" name="keepConnected" className="size-4 accent-[#f5a800]" />
        Manter conectado neste dispositivo
      </label>

      {error && (
        <p role="alert" aria-live="polite" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold leading-5 text-red-700">
          {error}
        </p>
      )}

      <button type="submit" disabled={loading} className="mt-6 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#2b2926] px-5 py-3.5 text-sm font-bold text-white shadow-lg transition hover:bg-[#8b5b05] disabled:cursor-wait disabled:opacity-60">
        {loading ? "Entrando..." : "Entrar na plataforma"}
        {!loading && <span aria-hidden="true">→</span>}
      </button>
    </form>
  );
}
