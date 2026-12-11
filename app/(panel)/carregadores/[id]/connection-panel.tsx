"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Link2, RefreshCcw, RotateCcw } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatRelative } from "@/lib/chargers";
import { ConfirmButton } from "../../../ui/confirm-button";
import { CopyButton } from "../../../ui/copy-button";
import { Field } from "../../../ui/field";

type Discovered = { id: string; chargeBoxId: string; vendor: string | null; model: string | null; lastSeenAt: string };

export function ConnectionPanel(props: {
  chargerId: string;
  pairingUrl: string;
  chargeBoxId: string;
  provisional: boolean;
  paired: boolean;
  vendor: string | null;
  model: string | null;
  firmwareVersion: string | null;
  serialNumber: string | null;
  lastConnectedAt: string | null;
  discovered: Discovered[];
}) {
  const router = useRouter();
  const [url, setUrl] = useState(props.pairingUrl);
  const [newId, setNewId] = useState("");
  const [saving, setSaving] = useState(false);

  async function call(path: string, init: RequestInit, success: string) {
    const response = await fetch(`/api/admin/chargers/${props.chargerId}${path}`, { ...init, headers: { "Content-Type": "application/json" } });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(result.error || "Não foi possível concluir.");
      return null;
    }
    toast.success(success);
    router.refresh();
    return result;
  }

  async function saveId() {
    setSaving(true);
    await call("", { method: "PATCH", body: JSON.stringify({ chargeBoxId: newId.trim() }) }, "ID OCPP atualizado.");
    setSaving(false);
    setNewId("");
  }

  return (
    <div className="divide-y">
      <div className="space-y-3 p-5">
        <div className="flex items-center gap-2">
          <Link2 className="size-4 text-muted-foreground" aria-hidden />
          <h3 className="font-display text-base font-semibold">Endereço de pareamento</h3>
        </div>
        <p className="text-sm leading-6 text-muted-foreground">Cole no campo de servidor OCPP do carregador. Funciona mesmo que o equipamento acrescente o próprio ID ao final do endereço.</p>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <code className="block min-w-0 flex-1 select-all break-all rounded-lg bg-muted px-3 py-2.5 font-mono text-xs leading-5">{url}</code>
          <CopyButton value={url} label="Copiar" />
        </div>
        <ConfirmButton
          trigger={<Button variant="outline" size="sm"><RefreshCcw aria-hidden /> Gerar novo endereço</Button>}
          title="Gerar um novo endereço?"
          description="O endereço atual deixa de funcionar na próxima conexão. Use isso se ele vazou. O carregador precisará ser reconfigurado com o novo."
          confirmLabel="Gerar novo endereço"
          onConfirm={async () => {
            const result = await call("/pairing", { method: "POST", body: JSON.stringify({ action: "regenerate" }) }, "Novo endereço gerado.");
            if (result?.ocppUrl) setUrl(result.ocppUrl);
          }}
        />
      </div>

      <div className="space-y-3 p-5">
        <h3 className="font-display text-base font-semibold">Equipamento</h3>
        {props.paired ? (
          <>
            <div className="flex items-center gap-2 text-sm text-success">
              <CheckCircle2 className="size-4" aria-hidden /> Pareado{props.lastConnectedAt ? ` · última conexão ${formatRelative(props.lastConnectedAt)}` : ""}
            </div>
            <dl className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2" data-numeric>
              <Info label="ID OCPP" value={props.chargeBoxId} mono />
              <Info label="Fabricante" value={props.vendor} />
              <Info label="Modelo" value={props.model} />
              <Info label="Firmware" value={props.firmwareVersion} />
              <Info label="Número de série" value={props.serialNumber} mono />
            </dl>
            <ConfirmButton
              trigger={<Button variant="outline" size="sm"><RotateCcw aria-hidden /> Trocar equipamento</Button>}
              title="Refazer o pareamento?"
              description="A estação volta ao estado “aguardando conexão”, recebe um novo endereço e esquece o equipamento atual. O histórico de recargas é mantido. Use ao substituir o carregador físico."
              confirmLabel="Refazer pareamento"
              destructive
              onConfirm={async () => {
                const result = await call("/pairing", { method: "POST", body: JSON.stringify({ action: "reset" }) }, "Pareamento reiniciado.");
                if (result?.ocppUrl) setUrl(result.ocppUrl);
              }}
            />
          </>
        ) : (
          <p className="text-sm leading-6 text-muted-foreground">Nenhum equipamento conectou ainda. Assim que ele se conectar pelo endereço acima, o ID, o modelo e o firmware aparecem aqui sozinhos.</p>
        )}
      </div>

      {!props.paired && props.discovered.length > 0 && (
        <div className="space-y-3 p-5">
          <h3 className="font-display text-base font-semibold">Equipamentos detectados sem cadastro</h3>
          <p className="text-sm leading-6 text-muted-foreground">Estes equipamentos conectaram usando o endereço antigo (com ID). Vincule o correto a esta estação.</p>
          <ul className="divide-y rounded-lg border">
            {props.discovered.map((item) => (
              <li key={item.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-mono text-sm">{item.chargeBoxId}</p>
                  <p className="text-xs text-muted-foreground">{[item.vendor, item.model].filter(Boolean).join(" ") || "Equipamento sem modelo informado"} · visto {formatRelative(item.lastSeenAt)}</p>
                </div>
                <ConfirmButton
                  trigger={<Button size="sm">Vincular</Button>}
                  title={`Vincular ${item.chargeBoxId}?`}
                  description="Este equipamento passa a ser o carregador desta estação."
                  confirmLabel="Vincular"
                  onConfirm={async () => void (await call("/adopt", { method: "POST", body: JSON.stringify({ discoveredId: item.id }) }, "Equipamento vinculado."))}
                />
              </li>
            ))}
          </ul>
        </div>
      )}

      <details className="p-5">
        <summary className="cursor-pointer text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring">Avançado: ID OCPP manual</summary>
        <div className="mt-4 max-w-md space-y-3">
          <p className="text-sm leading-6 text-muted-foreground">
            Só use se o equipamento se conecta pelo endereço antigo com ID fixo. Alterar o ID faz esse equipamento deixar de ser reconhecido até que a URL dele seja atualizada.
            {props.provisional && " Este carregador ainda usa um ID provisório."}
          </p>
          <Field label="Novo ID OCPP" htmlFor="new-id" hint="3 a 64 caracteres: letras, números, ponto, traço ou dois-pontos.">
            <Input id="new-id" value={newId} onChange={(e) => setNewId(e.target.value)} maxLength={64} spellCheck={false} autoComplete="off" />
          </Field>
          <Button variant="outline" size="sm" disabled={saving || newId.trim().length < 3} onClick={saveId}>Salvar ID</Button>
        </div>
      </details>
    </div>
  );
}

function Info({ label, value, mono = false }: { label: string; value: string | null; mono?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={mono ? "break-all font-mono text-[13px]" : ""}>{value || "—"}</dd>
    </div>
  );
}
