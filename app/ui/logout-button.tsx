"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function LogoutButton({ mobile = false }: { mobile?: boolean }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function logout() {
    if (loading) return;

    setLoading(true);

    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("Falha ao sair");

      router.replace("/login");
      router.refresh();
    } catch {
      setLoading(false);
    }
  }

  if (mobile) {
    return (
      <button
        type="button"
        onClick={logout}
        disabled={loading}
        className="min-h-11 px-3 text-sm font-bold text-[#8b5b05] disabled:opacity-60"
      >
        {loading ? "Saindo..." : "Sair"}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={logout}
      disabled={loading}
      title="Sair"
      aria-label="Sair da plataforma"
      className="grid size-9 place-items-center rounded-lg text-[#aaa398] transition hover:bg-white/10 hover:text-white disabled:opacity-60"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="size-4"
      >
        <path d="M10 17l5-5-5-5M15 12H3M21 19V5a2 2 0 0 0-2-2h-6" />
      </svg>
    </button>
  );
}
