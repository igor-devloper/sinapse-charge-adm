import "server-only";

import { randomBytes, randomInt } from "node:crypto";

/** Código curto impresso no QR (6 dígitos). Colisão é tratada pelo chamador com retry. */
export function generatePublicCode() {
  return String(randomInt(100_000, 1_000_000));
}

/** Segredo da URL OCPP de pareamento. 144 bits, seguro em path de URL. */
export function generatePairingToken() {
  return randomBytes(18).toString("base64url");
}

/** ID OCPP provisório até o carregador se apresentar sozinho. */
export function provisionalChargeBoxId(token: string) {
  return `pendente-${token.replace(/[^A-Za-z0-9]/g, "").slice(0, 8).toLowerCase()}`;
}

export function isProvisionalChargeBoxId(chargeBoxId: string) {
  return chargeBoxId.startsWith("pendente-");
}

export const CHARGE_BOX_ID_PATTERN = /^[A-Za-z0-9._:-]{3,64}$/;

export function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

function ocppBaseUrl() {
  return (
    process.env.OCPP_PUBLIC_URL ||
    process.env.OCPP_SERVICE_URL ||
    "wss://ocpp.sinapsecharge.com"
  )
    .replace(/^http/, "ws")
    .replace(/\/$/, "");
}

/** URL para colar no carregador. Se o equipamento acrescentar o próprio ID ao final, também funciona. */
export function pairingUrl(token: string) {
  return `${ocppBaseUrl()}/ocpp/pair/${token}`;
}

/** URL "antiga": só use se o carregador não aceita pareamento. */
export function directUrl(chargeBoxId: string) {
  return `${ocppBaseUrl()}/ocpp/${encodeURIComponent(chargeBoxId)}`;
}

/** Base pública do painel (para o link que o QR aponta). */
export function publicBaseUrl(requestUrl?: string) {
  const configured = process.env.NEXT_PUBLIC_APP_URL || process.env.APP_PUBLIC_URL;
  if (configured) return configured.replace(/\/$/, "");
  if (requestUrl) return new URL(requestUrl).origin;
  return "http://localhost:3000";
}
