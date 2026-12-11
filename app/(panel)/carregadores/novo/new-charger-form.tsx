"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { CheckCircle2, ChevronDown, Crosshair, Loader2, Printer, RadioTower } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { toCents } from "@/lib/money";
import { brl } from "@/lib/chargers";
import { CopyButton } from "../../../ui/copy-button";
import { Field, nativeSelectClass } from "../../../ui/field";

type Created = { id: string; publicCode: string; description: string; ocppUrl: string };
type Pairing = { paired: boolean; chargeBoxId: string; vendor: string | null; model: string | null; firmwareVersion: string | null; serialNumber: string | null };

export function NewChargerForm({ companies, lockedCompany }: { companies: { id: string; name: string }[]; lockedCompany: { id: string; name: string } | null }) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);
  const [isPublic, setIsPublic] = useState(true);
  const [price, setPrice] = useState("");
  const [cost, setCost] = useState("");
  const [created, setCreated] = useState<Created | null>(null);
  const latRef = useRef<HTMLInputElement>(null);
  const lngRef = useRef<HTMLInputElement>(null);

  const priceCents = toCents(price);
  const costCents = toCents(cost);
  const margin = priceCents !== null && costCents !== null ? priceCents - costCents : null;

  function fillCoordinates(lat: string, lng: string) {
    if (latRef.current) latRef.current.value = lat;
    if (lngRef.current) lngRef.current.value = lng;
  }

  // Colar "-23.55, -46.63" (cópia do Google Maps) no campo de latitude preenche os dois.
  function onPasteLatitude(event: React.ClipboardEvent<HTMLInputElement>) {
    const match = event.clipboardData.getData("text").match(/^\s*(-?\d+(?:[.,]\d+)?)\s*[,;\s]\s*(-?\d+(?:[.,]\d+)?)\s*$/);
    if (!match) return;
    event.preventDefault();
    fillCoordinates(match[1].replace(",", "."), match[2].replace(",", "."));
  }

  function locateMe() {
    navigator.geolocation?.getCurrentPosition(
      (position) => fillCoordinates(position.coords.latitude.toFixed(6), position.coords.longitude.toFixed(6)),
      () => setFormError("Não foi possível obter sua localização. Informe as coordenadas manualmente."),
      { timeout: 8000 },
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    const number = (name: string) => {
      const value = text(name).replace(",", ".");
      return value === "" ? null : Number(value);
    };

    const next: Record<string, string> = {};
    if (text("description").length < 2) next.description = "Dê um nome à estação.";
    if (priceCents === null || priceCents < 1) next.price = "Informe o preço, ex.: 2,20.";
    if (costCents === null) next.cost = "Informe o repasse, ex.: 0,90.";
    else if (priceCents !== null && costCents > priceCents) next.cost = "O repasse não pode ser maior que o preço cobrado.";
    const latitude = number("latitude");
    const longitude = number("longitude");
    if ((latitude !== null && !(latitude >= -90 && latitude <= 90)) || (longitude !== null && !(longitude >= -180 && longitude <= 180))) next.coords = "Coordenadas inválidas.";
    if ((latitude === null) !== (longitude === null)) next.coords = "Informe latitude e longitude juntas.";
    setErrors(next);
    setFormError("");
    if (Object.keys(next).length) return;

    setLoading(true);
    try {
      const response = await fetch("/api/carregadores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description: text("description"),
          companyId: lockedCompany?.id ?? (text("companyId") || undefined),
          addressStreet: text("addressStreet") || null,
          addressCity: text("addressCity") || null,
          addressState: text("addressState") || null,
          latitude,
          longitude,
          connectorCount: Number(text("connectorCount") || 1),
          pricePerKwhCents: priceCents,
          costPerKwhCents: costCents,
          isPublic,
          chargeBoxId: text("chargeBoxId") || undefined,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setFormError(result.error || "Não foi possível cadastrar. Tente novamente.");
        return;
      }
      setCreated(result);
    } catch {
      setFormError("Sem conexão com o servidor. Verifique a internet e tente de novo.");
    } finally {
      setLoading(false);
    }
  }

  // Tira o aviso de erro do campo assim que a pessoa volta a digitar nele.
  function clearFieldError(event: FormEvent<HTMLFormElement>) {
    const fieldToError: Record<string, string> = { description: "description", price: "price", cost: "cost", latitude: "coords", longitude: "coords" };
    const key = fieldToError[(event.target as HTMLElement).id];
    if (key && errors[key]) {
      setErrors((previous) => {
        const next = { ...previous };
        delete next[key];
        return next;
      });
    }
  }

  if (created) return <ConnectPanel created={created} onAnother={() => setCreated(null)} />;

  return (
    <form onSubmit={submit} onChange={clearFieldError} noValidate className="max-w-3xl divide-y rounded-xl border bg-card">
      <div role="group" aria-labelledby="sec-station" className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
        <h2 id="sec-station" className="font-display text-base font-semibold sm:col-span-2">Estação</h2>
        <Field label="Nome da estação" htmlFor="description" error={errors.description} hint="Como o motorista vê no app. Ex.: Shopping Centro, vaga 3." className="sm:col-span-2">
          <Input id="description" name="description" required maxLength={120} autoComplete="off" aria-invalid={!!errors.description} />
        </Field>
        {lockedCompany ? (
          <Field label="Empresa" htmlFor="company-locked" className="sm:col-span-2">
            <Input id="company-locked" value={lockedCompany.name} readOnly disabled />
          </Field>
        ) : (
          companies.length > 0 && (
            <Field label="Empresa" htmlFor="companyId" className="sm:col-span-2" hint="A estação aparece só no painel e no app dessa empresa.">
              <select id="companyId" name="companyId" required defaultValue="" className={nativeSelectClass}>
                <option value="" disabled>Selecione a empresa</option>
                {companies.map((company) => (
                  <option key={company.id} value={company.id}>{company.name}</option>
                ))}
              </select>
            </Field>
          )
        )}
        <div className="flex items-start justify-between gap-4 rounded-lg bg-muted/60 p-3.5 sm:col-span-2">
          <div>
            <p className="text-sm font-medium" id="public-label">Visível no aplicativo</p>
            <p className="mt-0.5 text-xs leading-5 text-muted-foreground">Desligue para estações de uso interno: elas continuam funcionando, mas não aparecem na lista do app.</p>
          </div>
          <Switch checked={isPublic} onCheckedChange={setIsPublic} aria-labelledby="public-label" />
        </div>
      </div>

      <div role="group" aria-labelledby="sec-location" className="grid gap-5 p-5 sm:grid-cols-6 sm:p-6">
        <h2 id="sec-location" className="font-display text-base font-semibold sm:col-span-6">Localização</h2>
        <Field label="Endereço" htmlFor="addressStreet" className="sm:col-span-6">
          <Input id="addressStreet" name="addressStreet" maxLength={160} autoComplete="street-address" />
        </Field>
        <Field label="Cidade" htmlFor="addressCity" className="sm:col-span-4">
          <Input id="addressCity" name="addressCity" maxLength={80} autoComplete="address-level2" />
        </Field>
        <Field label="UF" htmlFor="addressState" className="sm:col-span-2">
          <Input id="addressState" name="addressState" maxLength={2} className="uppercase" autoComplete="address-level1" />
        </Field>
        <Field label="Latitude" htmlFor="latitude" className="sm:col-span-3" error={errors.coords}>
          <Input ref={latRef} id="latitude" name="latitude" inputMode="decimal" placeholder="-23.550520" onPaste={onPasteLatitude} aria-invalid={!!errors.coords} />
        </Field>
        <Field label="Longitude" htmlFor="longitude" className="sm:col-span-3">
          <Input ref={lngRef} id="longitude" name="longitude" inputMode="decimal" placeholder="-46.633308" aria-invalid={!!errors.coords} />
        </Field>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-6">
          <Button type="button" variant="outline" size="sm" onClick={locateMe}><Crosshair aria-hidden /> Usar minha localização</Button>
          <p className="text-xs leading-5 text-muted-foreground">Opcional. No Google Maps, clique no local e cole as coordenadas no campo de latitude: os dois campos se preenchem.</p>
        </div>
      </div>

      <div role="group" aria-labelledby="sec-pricing" className="grid gap-5 p-5 sm:grid-cols-3 sm:p-6">
        <h2 id="sec-pricing" className="font-display text-base font-semibold sm:col-span-3">Conectores e tarifa</h2>
        <Field label="Conectores" htmlFor="connectorCount" hint="Quantas tomadas o equipamento tem.">
          <Input id="connectorCount" name="connectorCount" type="number" min={1} max={20} defaultValue={1} required />
        </Field>
        <Field label="Preço ao motorista (R$/kWh)" htmlFor="price" error={errors.price}>
          <Input id="price" inputMode="decimal" placeholder="2,20" value={price} onChange={(e) => setPrice(e.target.value)} aria-invalid={!!errors.price} />
        </Field>
        <Field label="Repasse à empresa (R$/kWh)" htmlFor="cost" error={errors.cost}>
          <Input id="cost" inputMode="decimal" placeholder="0,90" value={cost} onChange={(e) => setCost(e.target.value)} aria-invalid={!!errors.cost} />
        </Field>
        {margin !== null && margin >= 0 && (
          <p className="text-sm text-muted-foreground sm:col-span-3" data-numeric>
            A cada kWh: o motorista paga <strong className="text-foreground">{brl.format((priceCents ?? 0) / 100)}</strong>, a empresa recebe <strong className="text-foreground">{brl.format((costCents ?? 0) / 100)}</strong> e a plataforma fica com <strong className="text-foreground">{brl.format(margin / 100)}</strong>.
          </p>
        )}
      </div>

      <details className="group p-5 sm:p-6">
        <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden /> Avançado: meu carregador já tem um ID
        </summary>
        <div className="mt-4 max-w-md">
          <Field label="ID OCPP" htmlFor="chargeBoxId" hint="Só preencha se o equipamento não aceita o link de pareamento e você precisa usar o endereço com ID fixo. Letras, números, ponto, traço ou dois-pontos.">
            <Input id="chargeBoxId" name="chargeBoxId" maxLength={64} autoComplete="off" spellCheck={false} />
          </Field>
        </div>
      </details>

      <div className="flex flex-wrap items-center justify-between gap-3 bg-muted/40 p-5 sm:px-6">
        <p role="alert" className="min-h-5 text-sm text-destructive">{formError}</p>
        <div className="flex gap-2">
          <Button asChild variant="ghost"><Link href="/carregadores">Cancelar</Link></Button>
          <Button type="submit" disabled={loading}>
            {loading && <Loader2 className="animate-spin" aria-hidden />}
            {loading ? "Cadastrando..." : "Cadastrar e gerar link"}
          </Button>
        </div>
      </div>
    </form>
  );
}

function ConnectPanel({ created, onAnother }: { created: Created; onAnother: () => void }) {
  const [pairing, setPairing] = useState<Pairing | null>(null);
  const [gaveUp, setGaveUp] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (pairing?.paired) return;
    let cancelled = false;
    const startedAt = Date.now();
    const tick = async () => {
      try {
        const response = await fetch(`/api/admin/chargers/${created.id}/pairing`, { cache: "no-store" });
        if (response.ok && !cancelled) {
          const data = (await response.json()) as Pairing;
          setPairing(data);
          if (data.paired) return;
        }
      } catch {
        /* sem rede por instantes: tenta no próximo ciclo */
      }
      if (cancelled) return;
      if (Date.now() - startedAt > 15 * 60_000) return setGaveUp(true);
      timer = setTimeout(tick, 4000);
    };
    let timer = setTimeout(tick, 1500);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [created.id, pairing?.paired, attempt]);

  const paired = pairing?.paired;
  return (
    <div className="max-w-3xl divide-y rounded-xl border bg-card">
      <div className="p-5 sm:p-6">
        <h2 className="font-display text-lg font-semibold">{created.description} foi cadastrada</h2>
        <p className="mt-1 text-sm text-muted-foreground">Falta só ligar o equipamento a esta estação.</p>
      </div>

      <div className="space-y-3 p-5 sm:p-6">
        <h3 className="text-sm font-semibold">1. Cole este endereço no carregador</h3>
        <p className="text-sm leading-6 text-muted-foreground">
          No app ou no menu do fabricante, procure por <em>Servidor OCPP</em>, <em>Central System URL</em> ou <em>Backend</em> e cole o endereço abaixo. Se o campo pedir o ID separado, use qualquer um: o equipamento informa o dele sozinho.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <code className="block min-w-0 flex-1 select-all break-all rounded-lg bg-muted px-3 py-2.5 font-mono text-xs leading-5">{created.ocppUrl}</code>
          <CopyButton value={created.ocppUrl} label="Copiar endereço" />
        </div>
        <p className="text-xs text-muted-foreground">Este endereço é como uma senha da estação: não compartilhe publicamente. Dá para gerar outro a qualquer momento na aba Conexão.</p>
      </div>

      <div className="p-5 sm:p-6" aria-live="polite">
        <h3 className="text-sm font-semibold">2. Aguarde o equipamento aparecer</h3>
        {paired ? (
          <div className="mt-3 flex items-start gap-3 rounded-lg bg-success-soft p-4 text-success">
            <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden />
            <div className="text-sm">
              <p className="font-semibold">Carregador conectado e identificado.</p>
              <p className="mt-1 text-foreground/80">
                {[pairing?.vendor, pairing?.model].filter(Boolean).join(" ") || "Equipamento"} · ID <span className="font-mono">{pairing?.chargeBoxId}</span>
                {pairing?.firmwareVersion ? ` · firmware ${pairing.firmwareVersion}` : ""}
              </p>
            </div>
          </div>
        ) : gaveUp ? (
          <div className="mt-3 rounded-lg bg-muted p-4 text-sm">
            <p>Ainda não recebemos contato do equipamento. Confira se o carregador está ligado, com internet, e se o endereço foi salvo e o equipamento reiniciado.</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => { setGaveUp(false); setAttempt((n) => n + 1); }}>Continuar aguardando</Button>
          </div>
        ) : (
          <div className="mt-3 flex items-center gap-3 rounded-lg bg-muted p-4 text-sm">
            <RadioTower className="size-5 shrink-0 text-muted-foreground motion-safe:animate-pulse" aria-hidden />
            <p>Aguardando a primeira conexão. Você pode sair desta tela: o pareamento acontece mesmo assim.</p>
          </div>
        )}
      </div>

      <div className="flex flex-wrap justify-end gap-2 bg-muted/40 p-5 sm:px-6">
        <Button variant="ghost" onClick={onAnother}>Cadastrar outro</Button>
        <Button asChild variant="outline"><Link href={`/imprimir/carregador/${created.id}`} target="_blank"><Printer aria-hidden /> Imprimir QR</Link></Button>
        <Button asChild><Link href={`/carregadores/${created.id}`}>Abrir carregador</Link></Button>
      </div>
    </div>
  );
}
