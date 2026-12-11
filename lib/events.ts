import "server-only";

import type { Prisma } from "@/app/generated/prisma/client";
import { ChargePointEventType } from "@/app/generated/prisma/enums";
import { prisma } from "@/lib/db";

export type EventFilters = {
  companyId?: string | null;
  chargePointId?: string;
  type?: string;
  from?: string;
  to?: string;
  cursor?: string;
  limit?: number;
};

function parseDate(value: string | undefined, endOfDay = false) {
  if (!value) return undefined;
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}-03:00` : value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

/** Consulta paginada por cursor (id), do mais novo para o mais antigo. */
export async function queryEvents(filters: EventFilters) {
  const limit = Math.min(Math.max(filters.limit ?? 50, 1), 200);
  const type = filters.type && filters.type in ChargePointEventType ? (filters.type as ChargePointEventType) : undefined;
  const from = parseDate(filters.from);
  const to = parseDate(filters.to, true);

  const where: Prisma.ChargePointEventWhereInput = {
    ...(filters.chargePointId ? { chargePointId: filters.chargePointId } : {}),
    ...(filters.companyId ? { chargePoint: { companyId: filters.companyId } } : {}),
    ...(type ? { type } : {}),
    ...(from || to ? { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {}),
  };

  const rows = await prisma.chargePointEvent.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    ...(filters.cursor ? { cursor: { id: filters.cursor }, skip: 1 } : {}),
    include: { chargePoint: { select: { id: true, description: true, chargeBoxId: true, company: { select: { name: true } } } } },
  });
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  return { items, nextCursor: hasMore ? items[items.length - 1].id : null };
}

// Planilhas interpretam =, +, -, @ no começo da célula como fórmula.
function csvCell(value: unknown) {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function eventsToCsv(items: Awaited<ReturnType<typeof queryEvents>>["items"]) {
  const header = ["Data/hora (UTC)", "Empresa", "Carregador", "ID OCPP", "Tipo", "Conector", "Mensagem"];
  const lines = items.map((event) =>
    [
      event.createdAt.toISOString(),
      event.chargePoint.company.name,
      event.chargePoint.description ?? "",
      event.chargePoint.chargeBoxId,
      event.type,
      event.connectorId ?? "",
      event.message,
    ]
      .map(csvCell)
      .join(","),
  );
  return `﻿${[header.map(csvCell).join(","), ...lines].join("\r\n")}`;
}

/** Registro de auditoria de ações feitas pelo painel (não depende do serviço OCPP). */
export function logAdminEvent(chargePointId: string, message: string, data?: Prisma.InputJsonValue) {
  return prisma.chargePointEvent.create({ data: { chargePointId, type: "CONFIG", message, data } });
}
