import { NextResponse } from "next/server";

import { deleteSessionFromRequest } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    await deleteSessionFromRequest(request);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("POST /api/auth/logout", error);
    return NextResponse.json(
      { error: "Não foi possível sair agora. Tente novamente." },
      { status: 500 },
    );
  }
}
