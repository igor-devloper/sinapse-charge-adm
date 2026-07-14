import Link from "next/link";
import type { ReactNode } from "react";

import { Brand, Icon } from "./app-shell";
export { inputClass, labelClass } from "./form-styles";

export function FormLayout({
  eyebrow,
  title,
  description,
  children,
  back = "/",
  showBack = true,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
  back?: string;
  showBack?: boolean;
}) {
  return (
    <main className="min-h-screen bg-[#f5f3ee] lg:grid lg:grid-cols-[minmax(380px,.82fr)_1.18fr]">
      <section className="relative hidden overflow-hidden bg-[#2b2926] p-12 text-white lg:flex lg:flex-col">
        <div className="absolute -right-32 top-1/4 size-96 rounded-full bg-[#f5a800]/20 blur-3xl" />
        <div className="absolute -bottom-36 -left-20 size-96 rounded-full bg-[#ef7d00]/15 blur-3xl" />
        <Brand light />
        <div className="relative my-auto max-w-md">
          <span className="mb-7 grid size-14 place-items-center rounded-2xl bg-[#f5a800] text-[#2b2926] shadow-lg shadow-black/20">
            <Icon name="bolt" className="size-7" />
          </span>
          <h2 className="font-display text-4xl font-bold leading-tight tracking-[-.04em]">
            Energia que conecta negócios e pessoas.
          </h2>
          <p className="mt-5 text-sm leading-7 text-[#c8c1b7]">
            Controle toda a operação de recarga em uma plataforma simples,
            segura e feita para crescer.
          </p>
        </div>
        <p className="relative text-xs text-[#8e877d]">© 2026 Sinapse Charge</p>
      </section>

      <section className="flex min-h-screen items-center justify-center p-5 sm:p-10">
        <div className="w-full max-w-xl">
          <div className="mb-8 flex items-center justify-between lg:hidden">
            <Brand />
            {showBack && (
              <Link href={back} className="text-xs font-bold text-[#777168]">
                Voltar
              </Link>
            )}
          </div>
          {showBack && (
            <Link
              href={back}
              className="mb-8 hidden text-xs font-bold text-[#777168] hover:text-[#8b5b05] lg:inline-flex"
            >
              ‹ Voltar à plataforma
            </Link>
          )}
          <p className="text-xs font-bold uppercase tracking-[.18em] text-[#9a6500]">
            {eyebrow}
          </p>
          <h1 className="mt-3 font-display text-3xl font-bold tracking-[-.04em] text-[#2b2926] sm:text-4xl">
            {title}
          </h1>
          <p className="mt-3 text-sm leading-6 text-[#777168]">{description}</p>
          <div className="mt-8">{children}</div>
        </div>
      </section>
    </main>
  );
}

export function SubmitButton({ children }: { children: ReactNode }) {
  return (
    <button
      type="submit"
      className="mt-7 flex w-full items-center justify-center gap-2 rounded-xl bg-[#2b2926] px-5 py-3.5 text-sm font-bold text-white shadow-lg transition hover:bg-[#8b5b05]"
    >
      {children}
      <span aria-hidden="true">→</span>
    </button>
  );
}
