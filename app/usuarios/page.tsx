import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AppShell } from "../ui/app-shell";
import { UserRegistration } from "./user-registration";

export default async function UsersPage() {
  const user = await requireUser();
  if (user.role === "DRIVER") redirect("/");
  const users = await prisma.user.findMany({
    where:
      user.role === "COMPANY_ADMIN"
        ? { companyId: user.companyId!, role: "DRIVER" }
        : { role: "COMPANY_ADMIN" },
    include: { company: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  });
  const companies =
    user.role === "PLATFORM_ADMIN"
      ? await prisma.company.findMany({
          select: { id: true, name: true },
          orderBy: { name: "asc" },
        })
      : [];
  return (
    <AppShell active="Usuários" user={user}>
      <main className="mx-auto max-w-[1480px] p-5 sm:p-8">
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-bold text-cyan-700">Acessos</p>
            <h1 className="mt-2 font-display text-3xl font-bold text-slate-950">
              Usuários
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Gerencie quem pode acessar sua operação.
            </p>
          </div>
          {user.role === "PLATFORM_ADMIN" && <UserRegistration companies={companies} />}
        </header>
        <section className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="grid grid-cols-[1.2fr_1.4fr_.8fr_1fr] gap-4 bg-slate-50 px-5 py-3 text-[10px] font-bold uppercase text-slate-400">
            <span>Nome</span>
            <span>E-mail</span>
            <span>Papel</span>
            <span>Empresa</span>
          </div>
          {users.length === 0 ? (
            <p className="p-12 text-center text-sm text-slate-500">
              Nenhum usuário cadastrado.
            </p>
          ) : (
            users.map((item) => (
              <div
                key={item.id}
                className="grid grid-cols-[1.2fr_1.4fr_.8fr_1fr] gap-4 border-t border-slate-100 px-5 py-5 text-sm"
              >
                <strong>{item.name}</strong>
                <span className="text-slate-500">{item.email}</span>
                <span>
                  {item.role === "DRIVER" ? "Motorista" : "Administrador"}
                </span>
                <span className="text-slate-500">
                  {item.company?.name || "—"}
                </span>
              </div>
            ))
          )}
        </section>
      </main>
    </AppShell>
  );
}
