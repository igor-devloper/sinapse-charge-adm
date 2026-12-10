import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

// Valida o cabeçalho x-signature das notificações do Mercado Pago.
// Formato: "ts=<timestamp>,v1=<hmac sha256 em hex>", onde o HMAC é calculado
// sobre "id:<data.id da URL>;request-id:<x-request-id>;ts:<ts>;" com a chave
// secreta do webhook. Partes ausentes são omitidas do manifesto.
export function isValidMercadoPagoSignature({
  secret,
  signatureHeader,
  requestId,
  dataId,
}: {
  secret: string;
  signatureHeader: string | null;
  requestId: string | null;
  dataId: string | null;
}) {
  if (!signatureHeader) return false;

  const parts = Object.fromEntries(
    signatureHeader.split(",").map((part) => {
      const [key, ...value] = part.trim().split("=");
      return [key, value.join("=")];
    }),
  );
  const ts = parts.ts;
  const v1 = parts.v1;
  if (!ts || !v1) return false;

  let manifest = "";
  if (dataId) manifest += `id:${dataId.toLowerCase()};`;
  if (requestId) manifest += `request-id:${requestId};`;
  manifest += `ts:${ts};`;

  const expected = createHmac("sha256", secret).update(manifest).digest();
  let received: Buffer;
  try {
    received = Buffer.from(v1, "hex");
  } catch {
    return false;
  }

  return (
    received.length === expected.length && timingSafeEqual(received, expected)
  );
}
