"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { HEX_COLOR, onColorFor } from "@/lib/branding";
import { Field } from "./field";
import { BrandMark } from "./panel-shell";

type Initial = { name: string; slug: string; brandName: string; logoUrl: string; primaryColor: string; appUrl: string; isActive: boolean };

export function BrandingForm({ companyId, initial, canEditLegal }: { companyId: string; initial: Initial; canEditLegal: boolean }) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const set = (key: keyof Initial) => (value: string | boolean) => setValues((current) => ({ ...current, [key]: value }));

  const color = HEX_COLOR.test(values.primaryColor) ? values.primaryColor : "#f5a800";
  const onColor = onColorFor(color);
  const displayName = values.brandName.trim() || values.name;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (!HEX_COLOR.test(values.primaryColor)) next.primaryColor = "Use o formato #RRGGBB, ex.: #f5a800.";
    for (const key of ["logoUrl", "appUrl"] as const) {
      if (values[key] && !/^https?:\/\//i.test(values[key])) next[key] = "Use um link começando com https://";
    }
    if (canEditLegal && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(values.slug)) next.slug = "Use letras minúsculas, números e hifens.";
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      const response = await fetch(`/api/empresas/${companyId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandName: values.brandName.trim() || null,
          logoUrl: values.logoUrl.trim() || null,
          appUrl: values.appUrl.trim() || null,
          primaryColor: values.primaryColor,
          ...(canEditLegal ? { name: values.name.trim(), slug: values.slug, isActive: values.isActive } : {}),
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) return void toast.error(result.error || "Não foi possível salvar.");
      toast.success("Identidade da empresa atualizada.");
      router.refresh();
    } catch {
      toast.error("Sem conexão com o servidor.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-8 p-5 lg:grid-cols-[1fr_320px]">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Nome exibido ao motorista" htmlFor="b-brand" hint="Aparece no app, no QR e no painel. Vazio usa o nome legal." className="sm:col-span-2">
          <Input id="b-brand" value={values.brandName} onChange={(e) => set("brandName")(e.target.value)} maxLength={60} placeholder={values.name} />
        </Field>
        <Field label="Cor principal" htmlFor="b-color" error={errors.primaryColor}>
          <div className="flex items-center gap-2">
            <input type="color" aria-label="Escolher cor" value={color} onChange={(e) => set("primaryColor")(e.target.value)} className="h-8 w-10 cursor-pointer rounded-md border border-input bg-card p-0.5" />
            <Input id="b-color" value={values.primaryColor} onChange={(e) => set("primaryColor")(e.target.value)} maxLength={7} spellCheck={false} className="font-mono" aria-invalid={!!errors.primaryColor} />
          </div>
        </Field>
        <Field label="Link do aplicativo" htmlFor="b-app" hint="Para onde o botão “Abrir no aplicativo” leva (loja ou link universal)." error={errors.appUrl}>
          <Input id="b-app" type="url" value={values.appUrl} onChange={(e) => set("appUrl")(e.target.value)} placeholder="https://" maxLength={500} aria-invalid={!!errors.appUrl} />
        </Field>
        <Field label="Logo (link da imagem)" htmlFor="b-logo" hint="PNG ou SVG quadrado, com fundo transparente ou branco, hospedado em https." error={errors.logoUrl} className="sm:col-span-2">
          <Input id="b-logo" type="url" value={values.logoUrl} onChange={(e) => set("logoUrl")(e.target.value)} placeholder="https://" maxLength={500} aria-invalid={!!errors.logoUrl} />
        </Field>

        {canEditLegal && (
          <>
            <Field label="Razão social" htmlFor="b-name" className="sm:col-span-2">
              <Input id="b-name" value={values.name} onChange={(e) => set("name")(e.target.value)} maxLength={120} />
            </Field>
            <Field label="Identificador do app" htmlFor="b-slug" error={errors.slug} hint="Usado na URL e pelo app para buscar a marca. Mudar quebra apps já publicados.">
              <Input id="b-slug" value={values.slug} onChange={(e) => set("slug")(e.target.value.toLowerCase())} maxLength={48} spellCheck={false} className="font-mono" aria-invalid={!!errors.slug} />
            </Field>
            <div className="flex items-start justify-between gap-4 rounded-lg bg-muted/60 p-3.5">
              <div>
                <p className="text-sm font-medium" id="b-active-l">Empresa ativa</p>
                <p className="mt-0.5 text-xs leading-5 text-muted-foreground">Inativa, o app e os QR codes dela deixam de funcionar.</p>
              </div>
              <Switch checked={values.isActive} onCheckedChange={set("isActive")} aria-labelledby="b-active-l" />
            </div>
          </>
        )}

        <div className="flex justify-end sm:col-span-2">
          <Button type="submit" disabled={saving}>{saving && <Loader2 className="animate-spin" aria-hidden />} Salvar identidade</Button>
        </div>
      </div>

      <aside aria-label="Prévia" className="space-y-3 lg:border-l lg:pl-8">
        <p className="text-sm font-medium">Prévia</p>
        <div className="overflow-hidden rounded-xl border">
          <div className="flex items-center gap-3 bg-[#2b2926] p-3.5">
            <BrandMark name={displayName} logoUrl={values.logoUrl && /^https?:\/\//i.test(values.logoUrl) ? values.logoUrl : null} size={32} />
            <span className="truncate font-display text-sm font-bold text-white">{displayName}</span>
          </div>
          <div className="space-y-3 bg-background p-4">
            <p className="font-display text-base font-semibold">Shopping Centro</p>
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-success-soft px-2.5 py-1 text-xs font-medium text-success">Disponível</span>
            <div className="flex min-h-10 items-center justify-center rounded-lg px-4 text-sm font-semibold" style={{ background: color, color: onColor }}>Abrir no aplicativo</div>
          </div>
        </div>
        <p className="text-xs leading-5 text-muted-foreground">A cor do texto sobre o botão é escolhida automaticamente para manter a leitura.</p>
      </aside>
    </form>
  );
}
