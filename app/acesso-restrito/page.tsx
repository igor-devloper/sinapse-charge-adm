import type { Metadata } from "next";

import { requireUser } from "@/lib/auth";
import { LogoutButton } from "../ui/logout-button";

export const metadata: Metadata = { title: "Acesso restrito" };

export default async function RestrictedPage() {
  await requireUser();
  return (
    <main className="grid min-h-dvh place-items-center bg-background p-6">
      <div className="w-full max-w-md rounded-xl border bg-card p-8">
        <h1 className="font-display text-2xl font-bold">Este painel é da operação</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Sua conta é de motorista. Para carregar o veículo, pagar e ver seu histórico, use o aplicativo da rede de recarga.
        </p>
        <div className="mt-6 flex justify-end">
          <LogoutButton mobile />
        </div>
      </div>
    </main>
  );
}
