"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";
import { HELP_ITEM, NAV_GROUPS, type NavItem } from "./nav-config";

function isActive(item: NavItem, pathname: string) {
  return item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function NavLink({ item, pathname, onNavigate }: { item: NavItem; pathname: string; onNavigate?: () => void }) {
  const active = isActive(item, pathname);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand",
        active
          ? "bg-brand text-brand-foreground"
          : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-white",
      )}
    >
      <Icon className="size-[18px] shrink-0" aria-hidden />
      {item.label}
    </Link>
  );
}

/**
 * showPlatformItems: itens de gestão da plataforma (ex.: Empresas). Ficam ocultos quando o
 * administrador está "dentro" de uma empresa, para não oferecer ali o que é da plataforma.
 */
export function NavLinks({ showPlatformItems, onNavigate }: { showPlatformItems: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Principal" className="flex flex-1 flex-col gap-6">
      {NAV_GROUPS.map((group) => (
        <div key={group.label}>
          <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#8e877d]">{group.label}</p>
          <div className="space-y-0.5">
            {group.items
              .filter((item) => !item.platformOnly || showPlatformItems)
              .map((item) => (
                <NavLink key={item.href} item={item} pathname={pathname} onNavigate={onNavigate} />
              ))}
          </div>
        </div>
      ))}
      <div className="mt-auto">
        <NavLink item={HELP_ITEM} pathname={pathname} onNavigate={onNavigate} />
      </div>
    </nav>
  );
}
