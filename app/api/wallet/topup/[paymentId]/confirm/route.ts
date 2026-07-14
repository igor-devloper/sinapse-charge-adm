import { NextResponse } from "next/server";

import { getUserFromRequest } from "@/lib/auth";
import {
  PaymentReconciliationError,
  reconcilePayment,
} from "@/lib/wallet-credit";

export async function POST(
  request: Request,
  context: { params: Promise<{ paymentId: string }> },
) {
  const user = await getUserFromRequest(request);
  if (!user)
    return NextResponse.json({ error: "Sessão inválida." }, { status: 401 });
  const { paymentId } = await context.params;
  if (!/^\d+$/.test(paymentId))
    return NextResponse.json({ error: "Pagamento inválido." }, { status: 400 });

  try {
    return NextResponse.json(await reconcilePayment(paymentId, user.id));
  } catch (error) {
    if (error instanceof PaymentReconciliationError)
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    console.error("POST /api/wallet/topup/[paymentId]/confirm", error);
    return NextResponse.json(
      { error: "Não foi possível consultar o pagamento." },
      { status: 502 },
    );
  }
}
