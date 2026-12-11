import { NextResponse } from "next/server";

import { requireAdminRequest } from "@/lib/api";
import { prisma } from "@/lib/db";

export async function GET(request: Request) {
  const auth = await requireAdminRequest(request, { platformOnly: true });
  if ("response" in auth) return auth.response;
  const items = await prisma.discoveredChargePoint.findMany({ orderBy: { lastSeenAt: "desc" }, take: 100 });
  return NextResponse.json(items);
}
