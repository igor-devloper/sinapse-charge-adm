import { NextResponse } from "next/server";

import { getUserFromRequest } from "@/lib/auth";
import { getMercadoPagoClients } from "@/lib/mercadopago";
import { reconcilePayment } from "@/lib/wallet-credit";

export async function POST(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user)
    return NextResponse.json({ error: "Sessão inválida." }, { status: 401 });

  try {
    const end = new Date();
    const begin = new Date(end.getTime() - 30 * 24 * 60 * 60 * 1000);
    const search = await getMercadoPagoClients().payment.search({
      options: {
        sort: "date_created",
        criteria: "desc",
        range: "date_created",
        begin_date: begin.toISOString(),
        end_date: end.toISOString(),
        limit: 100,
      },
    });
    let credited = 0;
    for (const payment of search.results ?? []) {
      const metadata = payment.metadata as Record<string, unknown> | undefined;
      const ownerId =
        typeof metadata?.userId === "string"
          ? metadata.userId
          : typeof metadata?.user_id === "string"
            ? metadata.user_id
            : null;
      if (payment.status !== "approved" || ownerId !== user.id || !payment.id)
        continue;
      const result = await reconcilePayment(String(payment.id), user.id);
      if (result.credited) credited += 1;
    }
    return NextResponse.json({ synchronized: true, credited });
  } catch (error) {
    console.error("POST /api/wallet/reconcile", error);
    return NextResponse.json(
      { error: "Não foi possível sincronizar os pagamentos." },
      { status: 502 },
    );
  }
}
