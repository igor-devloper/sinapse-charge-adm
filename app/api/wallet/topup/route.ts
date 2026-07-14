import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getUserFromRequest } from "@/lib/auth";
import { getMercadoPagoClients } from "@/lib/mercadopago";
import { walletTopupSchema } from "@/schemas/wallet.schema";

export async function POST(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user)
    return NextResponse.json(
      { error: "Sessão inválida ou expirada." },
      { status: 401 },
    );
  const parsed = walletTopupSchema.safeParse(await request.json());
  if (!parsed.success)
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message },
      { status: 400 },
    );
  try {
    const idempotencyKey = randomUUID();
    const payment = await getMercadoPagoClients().payment.create({
      body: {
        transaction_amount: parsed.data.amountCents / 100,
        description: "Crédito Sinapse Charge",
        payment_method_id: "pix",
        payer: { email: user.email },
        metadata: { userId: user.id },
        external_reference: `wallet:${user.id}:${idempotencyKey}`,
        notification_url: `${new URL(request.url).origin}/api/webhooks/mercadopago`,
      },
      requestOptions: { idempotencyKey },
    });
    const data = payment.point_of_interaction?.transaction_data;
    return NextResponse.json({
      paymentId: payment.id,
      status: payment.status,
      qrCode: data?.qr_code,
      qrCodeBase64: data?.qr_code_base64,
      copyPaste: data?.qr_code,
    });
  } catch (error) {
    console.error("POST /api/wallet/topup", error);
    return NextResponse.json(
      { error: "Não foi possível gerar o PIX." },
      { status: 502 },
    );
  }
}
