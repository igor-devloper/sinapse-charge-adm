import "server-only";
import { MercadoPagoConfig, Payment, Customer, CustomerCard } from "mercadopago";

function getClient() {
  const accessToken = process.env.MERCADO_PAGO_ACCESS_TOKEN;
  if (!accessToken) throw new Error("MERCADO_PAGO_ACCESS_TOKEN não configurado");
  return new MercadoPagoConfig({ accessToken, options: { timeout: 5000 } });
}

export function getMercadoPagoClients() {
  const client = getClient();
  return { payment: new Payment(client), customer: new Customer(client), customerCard: new CustomerCard(client) };
}
