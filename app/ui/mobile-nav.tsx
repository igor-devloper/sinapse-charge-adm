"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { Menu } from "lucide-react";

import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { NavLinks } from "./nav-links";

/**
 * O dialog renderiza num portal, fora do elemento que define --brand. Por isso a cor da
 * empresa é reaplicada aqui: sem isso o menu mobile voltava ao âmbar da plataforma.
 */
export function MobileNav({ showPlatformItems, header, footer, brandStyle }: { showPlatformItems: boolean; header: ReactNode; footer: ReactNode; brandStyle: CSSProperties }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button type="button" aria-label="Abrir menu" className="grid size-10 place-items-center rounded-lg text-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-brand">
          <Menu className="size-5" aria-hidden />
        </button>
      </DialogTrigger>
      <DialogContent
        style={brandStyle}
        showCloseButton
        className="fixed top-0 left-0 flex h-dvh max-h-dvh w-[19rem] max-w-[85vw] translate-x-0 translate-y-0 flex-col gap-5 rounded-none border-0 bg-sidebar p-4 text-sidebar-foreground ring-0 sm:max-w-[19rem]"
      >
        <DialogTitle className="sr-only">Menu de navegação</DialogTitle>
        <DialogDescription className="sr-only">Acesse as áreas do painel.</DialogDescription>
        {header}
        <div className="flex-1 overflow-y-auto">
          <NavLinks showPlatformItems={showPlatformItems} onNavigate={() => setOpen(false)} />
        </div>
        {footer}
      </DialogContent>
    </Dialog>
  );
}
