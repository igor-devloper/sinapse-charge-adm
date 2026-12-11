import { NextResponse } from "next/server";

import { apiError, loadChargePointFor, requireAdminRequest } from "@/lib/api";
import { eventsToCsv, queryEvents } from "@/lib/events";
import { eventsQuerySchema } from "@/schemas/charger.schema";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  const auth = await requireAdminRequest(request);
  if ("response" in auth) return auth.response;
  const loaded = await loadChargePointFor(auth.user, (await context.params).id);
  if ("response" in loaded) return loaded.response;

  const url = new URL(request.url);
  const parsed = eventsQuerySchema.safeParse(Object.fromEntries(url.searchParams));
  if (!parsed.success) return apiError("Filtro inválido.", 400);

  const wantsCsv = url.searchParams.get("format") === "csv";
  const result = await queryEvents({ ...parsed.data, chargePointId: loaded.chargePoint.id, limit: wantsCsv ? 5000 : parsed.data.limit, cursor: wantsCsv ? undefined : parsed.data.cursor });

  if (wantsCsv) {
    return new NextResponse(eventsToCsv(result.items), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="log-${loaded.chargePoint.publicCode}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }
  return NextResponse.json({ items: result.items, nextCursor: result.nextCursor });
}
