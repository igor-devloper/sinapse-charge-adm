import Link from "next/link";
import Image from "next/image";
import type { ReactNode, SVGProps } from "react";

import logoSinapse from "@/public/icon.png";

import { requireUser } from "@/lib/auth";
import { LogoutButton } from "./logout-button";

type IconName =
  | "grid"
  | "station"
  | "bolt"
  | "users"
  | "building"
  | "card"
  | "chart"
  | "settings"
  | "help"
  | "logout"
  | "plus"
  | "arrowUpRight"
  | "energy"
  | "wallet"
  | "chevron";

const paths: Record<IconName, ReactNode> = {
  grid: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="2" />
      <rect x="14" y="3" width="7" height="7" rx="2" />
      <rect x="3" y="14" width="7" height="7" rx="2" />
      <rect x="14" y="14" width="7" height="7" rx="2" />
    </>
  ),
  station: (
    <>
      <rect x="5" y="3" width="11" height="18" rx="2" />
      <path d="M8 7h5M9 13h3M16 8h2l2 3v7a2 2 0 0 1-2 2h-2" />
    </>
  ),
  bolt: <path d="m13 2-9 12h7l-1 8 9-12h-7l1-8Z" />,
  users: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
    </>
  ),
  building: (
    <>
      <path d="M3 21h18M6 21V5l6-3 6 3v16M9 9h.01M15 9h.01M9 13h.01M15 13h.01M9 17h6" />
    </>
  ),
  card: (
    <>
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <path d="M2 10h20" />
    </>
  ),
  chart: (
    <>
      <path d="M3 3v18h18" />
      <path d="m7 16 4-5 4 3 5-7" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.83 2.83-.06-.06a1.7 1.7 0 0 0-1.88-.34 1.7 1.7 0 0 0-1.03 1.55V21h-4v-.08A1.7 1.7 0 0 0 9 19.37a1.7 1.7 0 0 0-1.88.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 0 0 4.63 15 1.7 1.7 0 0 0 3.08 14H3v-4h.08A1.7 1.7 0 0 0 4.63 9a1.7 1.7 0 0 0-.34-1.88l-.06-.06 2.83-2.83.06.06A1.7 1.7 0 0 0 9 4.63h.01A1.7 1.7 0 0 0 10 3.08V3h4v.08A1.7 1.7 0 0 0 15 4.63a1.7 1.7 0 0 0 1.88-.34l.06-.06 2.83 2.83-.06.06A1.7 1.7 0 0 0 19.37 9v.01A1.7 1.7 0 0 0 20.92 10H21v4h-.08A1.7 1.7 0 0 0 19.4 15Z" />
    </>
  ),
  help: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M9.1 9a3 3 0 1 1 5.83 1c0 2-3 2-3 4M12 18h.01" />
    </>
  ),
  logout: (
    <>
      <path d="M10 17l5-5-5-5M15 12H3M21 19V5a2 2 0 0 0-2-2h-6" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  arrowUpRight: <path d="M7 17 17 7M7 7h10v10" />,
  energy: (
    <>
      <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4" />
      <circle cx="12" cy="12" r="4" />
    </>
  ),
  wallet: (
    <>
      <path d="M20 7V5a2 2 0 0 0-2-2H5a3 3 0 0 0 0 6h15v10a2 2 0 0 1-2 2H5a3 3 0 0 1-3-3V6" />
      <path d="M16 14h.01" />
    </>
  ),
  chevron: <path d="m9 18 6-6-6-6" />,
};
export function Icon({
  name,
  ...props
}: { name: IconName } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {paths[name]}
    </svg>
  );
}

const nav = [
  { label: "Visão geral", href: "/", icon: "grid" },
  { label: "Carregadores", href: "/carregadores", icon: "station" },
  { label: "Recargas", href: "#", icon: "bolt" },
  { label: "Usuários", href: "/usuarios", icon: "users" },
  { label: "Empresas", href: "/empresas", icon: "building" },
  { label: "Financeiro", href: "/financeiro", icon: "card" },
  { label: "Relatórios", href: "#", icon: "chart" },
] as const;
export function Brand({ light = false }: { light?: boolean }) {
  return (
    <Link
      href="/"
      className={`flex items-center justify-center`}
      aria-label="Sinapse Charge"
    >
      <Image
        src={logoSinapse}
        alt="Sinapse Charge"
        priority
        className="h-12 w-96 object-contain"
      />
    </Link>
  );
}

const roleLabels = {
  PLATFORM_ADMIN: "Administrador Sinapse",
  COMPANY_ADMIN: "Administrador da empresa",
  DRIVER: "Motorista",
} as const;

type ShellUser = {
  name: string;
  role: keyof typeof roleLabels;
};

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

export async function AppShell({
  children,
  active,
  user,
}: {
  children: ReactNode;
  active: string;
  user?: ShellUser;
}) {
  const currentUser = user ?? (await requireUser());

  return (
    <div className="min-h-screen bg-[#f5f3ee] lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="hidden min-h-screen flex-col bg-[#2b2926] px-4 py-6 lg:flex">
        <div className="mx-11 flex ">
          <Brand light />
          <h1 className="text-[#aaa398] font-bold font-display">
            Sinapse Charge
          </h1>
        </div>
        <nav className="mt-10 space-y-1">
          {nav
            .filter(
              (item) =>
                item.label !== "Empresas" ||
                currentUser.role === "PLATFORM_ADMIN",
            )
            .map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition ${active === item.label ? "bg-[#f5a800] text-[#2b2926]" : "text-[#c8c1b7] hover:bg-white/5 hover:text-white"}`}
              >
                <Icon name={item.icon} className="size-[18px]" />
                {item.label}
              </Link>
            ))}
        </nav>
        <div className="mt-auto space-y-1 border-t border-white/10 pt-5">
          <Link
            href="#"
            className="flex items-center gap-3 px-3 py-2.5 text-sm font-semibold text-[#aaa398]"
          >
            <Icon name="settings" className="size-[18px]" />
            Configurações
          </Link>
          <Link
            href="#"
            className="flex items-center gap-3 px-3 py-2.5 text-sm font-semibold text-[#aaa398]"
          >
            <Icon name="help" className="size-[18px]" />
            Ajuda e suporte
          </Link>
          <div className="mt-4 flex items-center gap-3 rounded-xl bg-white/5 p-3">
            <span className="grid size-9 place-items-center rounded-full bg-[#ffe09a] text-xs font-bold text-[#6b4500]">
              {initials(currentUser.name)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-white">
                {currentUser.name}
              </p>
              <p className="truncate text-[10px] text-[#8e877d]">
                {roleLabels[currentUser.role]}
              </p>
            </div>
            <LogoutButton />
          </div>
        </div>
      </aside>
      <div>
        <div className="flex items-center justify-between border-b border-[#e7e1d7] bg-white px-5 py-3 lg:hidden">
          <Brand />
          <LogoutButton mobile />
        </div>
        {children}
      </div>
    </div>
  );
}
