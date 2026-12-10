import { NextResponse } from "next/server";

import { isValidMercadoPagoSignature } from "@/lib/mercadopago-signature";
import {
  PaymentReconciliationError,
  reconcilePayment,
} from "@/lib/wallet-credit";

function paymentIdFrom(body: unknown, url: string) {
  if (body && typeof body === "object") {
    const value = body as { data?: { id?: unknown }; id?: unknown };
    const id = value.data?.id ?? value.id;
    if (typeof id === "string" || typeof id === "number") return String(id);
  }
  return (
    new URL(url).searchParams.get("data.id") ||
    new URL(url).searchParams.get("id")
  );
}

function isPaymentEvent(body: unknown, url: string) {
  const value =
    body && typeof body === "object"
      ? (body as { type?: unknown; action?: unknown })
      : {};
  const type = String(value.type ?? "").toLowerCase();
  const action = String(value.action ?? "").toLowerCase();
  const topic = String(
    new URL(url).searchParams.get("topic") ??
      new URL(url).searchParams.get("type") ??
      "",
  ).toLowerCase();
  return (
    type === "payment" || topic === "payment" || action.startsWith("payment.")
  );
}

export async function POST(request: Request) {
  // Com a chave configurada, só aceita notificações assinadas pelo Mercado
  // Pago. Sem ela o comportamento antigo continua (a cobrança já é conferida
  // na API do Mercado Pago em reconcilePayment).
  const webhookSecret = process.env.MERCADO_PAGO_WEBHOOK_SECRET?.trim();
  if (webhookSecret) {
    const valid = isValidMercadoPagoSignature({
      secret: webhookSecret,
      signatureHeader: request.headers.get("x-signature"),
      requestId: request.headers.get("x-request-id"),
      dataId: new URL(request.url).searchParams.get("data.id"),
    });
    if (!valid) {
      return NextResponse.json({ error: "Assinatura inválida." }, { status: 401 });
    }
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ received: true, ignored: true });
  }

  // A URL pode receber outros eventos do painel do Mercado Pago. Eles não
  // pertencem ao fluxo de carteira e devem ser reconhecidos sem erro.
  if (!isPaymentEvent(body, request.url)) {
    return NextResponse.json({ received: true, ignored: true });
  }
  const paymentId = paymentIdFrom(body, request.url);
  if (!paymentId) {
    return NextResponse.json({ received: true, ignored: true });
  }

  try {
    const result = await reconcilePayment(paymentId);
    return NextResponse.json({ received: true, ...result });
  } catch (error) {
    if (error instanceof PaymentReconciliationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    console.error("POST /api/webhooks/mercadopago", error);
    return NextResponse.json(
      { error: "Não foi possível processar a notificação." },
      { status: 500 },
    );
  }
}
