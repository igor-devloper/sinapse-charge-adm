import type { CSSProperties, ReactNode } from "react";

import type { AdminContext } from "@/lib/scope";
import { CompanySwitcher, ScopeBanner } from "./company-switcher";
import { LogoutButton } from "./logout-button";
import { MobileNav } from "./mobile-nav";
import { NavLinks } from "./nav-links";

const roleLabel = { PLATFORM_ADMIN: "Administrador Sinapse", COMPANY_ADMIN: "Administrador da empresa" } as const;

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

/** Logo da empresa, ou monograma na cor da marca quando não há logo. */
export function BrandMark({ name, logoUrl, size = 36 }: { name: string; logoUrl: string | null; size?: number }) {
  if (logoUrl) {
    // eslint-disable-next-line @next/next/no-img-element -- domínio do logo é escolhido pelo cliente
    return <img src={logoUrl} alt="" width={size} height={size} referrerPolicy="no-referrer" className="shrink-0 rounded-lg bg-white object-contain" style={{ width: size, height: size }} />;
  }
  return (
    <span aria-hidden className="grid shrink-0 place-items-center rounded-lg bg-brand font-display text-sm font-bold text-brand-foreground" style={{ width: size, height: size }}>
      {initials(name) || "SC"}
    </span>
  );
}

function SidebarHeader({ context }: { context: AdminContext }) {
  const { brand } = context;
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 px-1">
        <BrandMark name={brand.name} logoUrl={brand.logoUrl} />
        <div className="min-w-0">
          <p className="truncate font-display text-[15px] font-bold leading-tight text-white">{brand.name}</p>
          <p className="truncate text-[11px] text-[#8e877d]">{context.company ? "Painel da operação" : "Plataforma Sinapse Charge"}</p>
        </div>
      </div>
      {context.isPlatform && (
        <CompanySwitcher
          companies={context.companies.map(({ id, name, primaryColor }) => ({ id, name, primaryColor }))}
          currentId={context.companyId}
        />
      )}
    </div>
  );
}

function SidebarFooter({ context }: { context: AdminContext }) {
  return (
    <div className="flex items-center gap-3 rounded-lg bg-sidebar-accent p-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#ffe09a] text-xs font-bold text-[#6b4500]">{initials(context.user.name)}</span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-semibold text-white">{context.user.name}</p>
        <p className="truncate text-[11px] text-[#8e877d]">{roleLabel[context.user.role]}</p>
      </div>
      <LogoutButton />
    </div>
  );
}

export function PanelShell({ context, children }: { context: AdminContext; children: ReactNode }) {
  const style = { "--brand": context.brand.color, "--brand-foreground": context.brand.onColor } as CSSProperties;
  return (
    <div style={style} className="min-h-dvh bg-background lg:grid lg:grid-cols-[256px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 overflow-y-auto bg-sidebar px-4 py-5 print:hidden lg:flex">
        <SidebarHeader context={context} />
        <NavLinks showPlatformItems={context.isPlatform && !context.company} />
        <SidebarFooter context={context} />
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b bg-card px-4 py-2 print:hidden lg:hidden">
          <div className="flex min-w-0 items-center gap-3">
            <BrandMark name={context.brand.name} logoUrl={context.brand.logoUrl} size={32} />
            <span className="truncate font-display text-sm font-bold">{context.brand.name}</span>
          </div>
          <MobileNav showPlatformItems={context.isPlatform && !context.company} brandStyle={style} header={<SidebarHeader context={context} />} footer={<SidebarFooter context={context} />} />
        </header>
        {context.isPlatform && context.company && <ScopeBanner companyName={context.company.name} brandColor={context.brand.color} />}
        <main className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
