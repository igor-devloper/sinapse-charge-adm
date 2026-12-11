import { NextResponse } from "next/server";

import { apiError, requireAdminRequest } from "@/lib/api";
import { eventsToCsv, queryEvents } from "@/lib/events";
import { eventsQuerySchema } from "@/schemas/charger.schema";

// CSV do log geral. COMPANY_ADMIN é sempre limitado à própria empresa; PLATFORM_ADMIN pode filtrar por companyId.
export async function GET(request: Request) {
  const auth = await requireAdminRequest(request);
  if ("response" in auth) return auth.response;
  const url = new URL(request.url);
  const parsed = eventsQuerySchema.safeParse(Object.fromEntries(url.searchParams));
  if (!parsed.success) return apiError("Filtro inválido.", 400);

  const companyId = auth.user.role === "COMPANY_ADMIN" ? auth.user.companyId : url.searchParams.get("companyId");
  const result = await queryEvents({ ...parsed.data, companyId, limit: 5000, cursor: undefined });
  return new NextResponse(eventsToCsv(result.items), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="logs.csv"', "Cache-Control": "no-store" },
  });
}
