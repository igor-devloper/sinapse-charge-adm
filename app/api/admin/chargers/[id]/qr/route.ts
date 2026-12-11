import { NextResponse } from "next/server";

import { apiError, loadChargePointFor, requireAdminRequest } from "@/lib/api";
import { qrPng, qrSvg, stationUrl } from "@/lib/qr";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminRequest(request);
  if ("response" in auth) return auth.response;
  const loaded = await loadChargePointFor(auth.user, (await context.params).id);
  if ("response" in loaded) return loaded.response;

  const format = new URL(request.url).searchParams.get("format");
  if (format !== "svg" && format !== "png") return apiError("Formato inválido. Use svg ou png.", 400);

  const url = await stationUrl(loaded.chargePoint.publicCode);
  const name = `qr-${loaded.chargePoint.publicCode}.${format}`;
  const headers = { "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "private, no-store" };
  if (format === "svg") return new NextResponse(await qrSvg(url), { headers: { ...headers, "Content-Type": "image/svg+xml" } });
  return new NextResponse(new Uint8Array(await qrPng(url)), { headers: { ...headers, "Content-Type": "image/png" } });
}
