import type { ReactNode } from "react";

import { getAdminContext } from "@/lib/scope";
import { PanelShell } from "../ui/panel-shell";

// A shell vive aqui: sidebar e seletor de empresa persistem entre páginas.
// Cada página ainda valida acesso e escopo por conta própria (nunca confie só no layout).
export default async function PanelLayout({ children }: { children: ReactNode }) {
  const context = await getAdminContext();
  return <PanelShell context={context}>{children}</PanelShell>;
}
