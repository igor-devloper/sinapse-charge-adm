import "server-only";

import { headers } from "next/headers";
import QRCode from "qrcode";

import { publicBaseUrl } from "@/lib/codes";

/** Link que o QR aponta. Usa o domínio configurado (NEXT_PUBLIC_APP_URL) ou o da requisição atual. */
export async function stationUrl(publicCode: string) {
  const configured = process.env.NEXT_PUBLIC_APP_URL || process.env.APP_PUBLIC_URL;
  if (configured) return `${publicBaseUrl()}/c/${publicCode}`;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  return `${host ? `${proto}://${host}` : publicBaseUrl()}/c/${publicCode}`;
}

const options = { margin: 1, errorCorrectionLevel: "M" as const, color: { dark: "#2b2926", light: "#ffffff" } };

export function qrSvg(url: string) {
  return QRCode.toString(url, { ...options, type: "svg" });
}

export function qrPng(url: string, width = 1024) {
  return QRCode.toBuffer(url, { ...options, type: "png", width });
}
