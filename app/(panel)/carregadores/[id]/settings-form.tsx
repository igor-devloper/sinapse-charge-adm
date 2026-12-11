"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { brl } from "@/lib/chargers";
import { centsToInput, toCents } from "@/lib/money";
import { ConfirmButton } from "../../../ui/confirm-button";
import { Field } from "../../../ui/field";

type Initial = {
  description: string;
  addressStreet: string;
  addressCity: string;
  addressState: string;
  latitude: number | null;
  longitude: number | null;
  isPublic: boolean;
  isActive: boolean;
  pricePerKwhCents: number | null;
  costPerKwhCents: number | null;
};

export function SettingsForm({ chargerId, initial }: { chargerId: string; initial: Initial }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isPublic, setIsPublic] = useState(initial.isPublic);
  const [isActive, setIsActive] = useState(initial.isActive);
  const [price, setPrice] = useState(centsToInput(initial.pricePerKwhCents));
  const [cost, setCost] = useState(centsToInput(initial.costPerKwhCents));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    const coord = (name: string) => (text(name) === "" ? null : Number(text(name).replace(",", ".")));
    const priceCents = toCents(price);
    const costCents = toCents(cost);

    const next: Record<string, string> = {};
    if (text("description").length < 2) next.description = "Dê um nome à estação.";
    if (priceCents === null || priceCents < 1) next.price = "Informe o preço, ex.: 2,20.";
    if (costCents === null) next.cost = "Informe o repasse, ex.: 0,90.";
    else if (priceCents !== null && costCents > priceCents) next.cost = "O repasse não pode ser maior que o preço cobrado.";
    const latitude = coord("latitude");
    const longitude = coord("longitude");
    if ((latitude === null) !== (longitude === null)) next.coords = "Informe latitude e longitude juntas.";
    else if ((latitude !== null && !(latitude >= -90 && latitude <= 90)) || (longitude !== null && !(longitude >= -180 && longitude <= 180))) next.coords = "Coordenadas inválidas.";
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      const response = await fetch(`/api/admin/chargers/${chargerId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description: text("description"),
          addressStreet: text("addressStreet") || null,
          addressCity: text("addressCity") || null,
          addressState: text("addressState") || null,
          latitude,
          longitude,
          isPublic,
          isActive,
          pricePerKwhCents: priceCents,
          costPerKwhCents: costCents,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) return void toast.error(result.error || "Não foi possível salvar.");
      toast.success("Alterações salvas.");
      router.refresh();
    } catch {
      toast.error("Sem conexão com o servidor.");
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    const response = await fetch(`/api/admin/chargers/${chargerId}`, { method: "DELETE" });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) return void toast.error(result.error || "Não foi possível excluir.");
    toast.success(result.archived ? "Carregador desabilitado (há histórico de recargas)." : "Carregador excluído.");
    router.push("/carregadores");
    router.refresh();
  }

  const priceCents = toCents(price);
  const costCents = toCents(cost);
  const margin = priceCents !== null && costCents !== null ? priceCents - costCents : null;

  return (
    <div className="divide-y">
      <form onSubmit={submit} noValidate className="grid gap-5 p-5 sm:grid-cols-6">
        <Field label="Nome da estação" htmlFor="s-description" className="sm:col-span-6" error={errors.description}>
          <Input id="s-description" name="description" defaultValue={initial.description} maxLength={120} required />
        </Field>
        <Field label="Endereço" htmlFor="s-street" className="sm:col-span-6">
          <Input id="s-street" name="addressStreet" defaultValue={initial.addressStreet} maxLength={160} />
        </Field>
        <Field label="Cidade" htmlFor="s-city" className="sm:col-span-4">
          <Input id="s-city" name="addressCity" defaultValue={initial.addressCity} maxLength={80} />
        </Field>
        <Field label="UF" htmlFor="s-state" className="sm:col-span-2">
          <Input id="s-state" name="addressState" defaultValue={initial.addressState} maxLength={2} className="uppercase" />
        </Field>
        <Field label="Latitude" htmlFor="s-lat" className="sm:col-span-3" error={errors.coords}>
          <Input id="s-lat" name="latitude" inputMode="decimal" defaultValue={initial.latitude ?? ""} />
        </Field>
        <Field label="Longitude" htmlFor="s-lng" className="sm:col-span-3">
          <Input id="s-lng" name="longitude" inputMode="decimal" defaultValue={initial.longitude ?? ""} />
        </Field>

        <Field label="Preço ao motorista (R$/kWh)" htmlFor="s-price" className="sm:col-span-3" error={errors.price}>
          <Input id="s-price" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
        </Field>
        <Field label="Repasse à empresa (R$/kWh)" htmlFor="s-cost" className="sm:col-span-3" error={errors.cost}>
          <Input id="s-cost" inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} />
        </Field>
        {margin !== null && margin >= 0 && (
          <p className="text-sm text-muted-foreground sm:col-span-6" data-numeric>Margem da plataforma: <strong className="text-foreground">{brl.format(margin / 100)}/kWh</strong>. Recargas já iniciadas mantêm o preço da reserva.</p>
        )}

        <div className="flex items-start justify-between gap-4 rounded-lg bg-muted/60 p-3.5 sm:col-span-3">
          <div>
            <p className="text-sm font-medium" id="s-public-l">Visível no aplicativo</p>
            <p className="mt-0.5 text-xs leading-5 text-muted-foreground">Desligado, só quem tem o QR acessa.</p>
          </div>
          <Switch checked={isPublic} onCheckedChange={setIsPublic} aria-labelledby="s-public-l" />
        </div>
        <div className="flex items-start justify-between gap-4 rounded-lg bg-muted/60 p-3.5 sm:col-span-3">
          <div>
            <p className="text-sm font-medium" id="s-active-l">Estação habilitada</p>
            <p className="mt-0.5 text-xs leading-5 text-muted-foreground">Desabilitada, não aceita novas recargas.</p>
          </div>
          <Switch checked={isActive} onCheckedChange={setIsActive} aria-labelledby="s-active-l" />
        </div>

        <div className="flex justify-end sm:col-span-6">
          <Button type="submit" disabled={saving}>
            {saving && <Loader2 className="animate-spin" aria-hidden />} Salvar alterações
          </Button>
        </div>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <h3 className="font-display text-base font-semibold">Excluir carregador</h3>
          <p className="mt-0.5 max-w-prose text-sm text-muted-foreground">Sem histórico de recargas, a estação é apagada. Com histórico, ela é apenas desabilitada para preservar o financeiro.</p>
        </div>
        <ConfirmButton
          trigger={<Button variant="destructive"><Trash2 aria-hidden /> Excluir</Button>}
          title="Excluir este carregador?"
          description="O QR impresso deixa de funcionar. Esta ação não pode ser desfeita."
          confirmLabel="Excluir"
          destructive
          onConfirm={remove}
        />
      </div>
    </div>
  );
}
