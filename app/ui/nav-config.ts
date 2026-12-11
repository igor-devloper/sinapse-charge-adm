import {
  BarChart3,
  BatteryCharging,
  Building2,
  LayoutDashboard,
  LifeBuoy,
  Palette,
  ScrollText,
  Users,
  Wallet,
  Zap,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { label: string; href: string; icon: LucideIcon; platformOnly?: boolean; exact?: boolean };

export const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "Operação",
    items: [
      { label: "Visão geral", href: "/", icon: LayoutDashboard, exact: true },
      { label: "Carregadores", href: "/carregadores", icon: Zap },
      { label: "Recargas", href: "/recargas", icon: BatteryCharging },
      { label: "Logs", href: "/logs", icon: ScrollText },
    ],
  },
  {
    label: "Gestão",
    items: [
      { label: "Relatórios", href: "/relatorios", icon: BarChart3 },
      { label: "Financeiro", href: "/financeiro", icon: Wallet },
      { label: "Usuários", href: "/usuarios", icon: Users },
      { label: "Empresas", href: "/empresas", icon: Building2, platformOnly: true },
      { label: "Marca e app", href: "/configuracoes", icon: Palette },
    ],
  },
];

export const HELP_ITEM: NavItem = { label: "Ajuda e suporte", href: "/ajuda", icon: LifeBuoy };
