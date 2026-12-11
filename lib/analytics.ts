import "server-only";

import { Prisma } from "@/app/generated/prisma/client";
import { prisma } from "@/lib/db";

const TZ = "America/Sao_Paulo";

type Filter = { companyId?: string | null; chargePointId?: string };

// Timestamps são gravados em UTC (timestamp sem fuso): primeiro marca como UTC, depois converte.
const localTs = Prisma.sql`((t."startTimestamp" AT TIME ZONE 'UTC') AT TIME ZONE ${TZ})`;

function filters({ companyId, chargePointId }: Filter) {
  return Prisma.sql`
    ${companyId ? Prisma.sql`AND p."companyId" = ${companyId}` : Prisma.empty}
    ${chargePointId ? Prisma.sql`AND p."id" = ${chargePointId}` : Prisma.empty}`;
}

export type DayPoint = { date: string; energyWh: number; sessions: number; incomeCents: number };

function dayKey(date: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

/** Série diária (preenche com zero os dias sem recarga). Recargas canceladas ficam de fora. */
export async function dailySeries(filter: Filter, days: number): Promise<DayPoint[]> {
  const rows = await prisma.$queryRaw<{ day: string; energyWh: bigint; sessions: bigint; incomeCents: bigint }[]>`
    SELECT to_char(${localTs}::date, 'YYYY-MM-DD') AS day,
           COALESCE(SUM(t."energyWh"), 0)::bigint AS "energyWh",
           COUNT(*)::bigint AS sessions,
           COALESCE(SUM(t."incomeCents") FILTER (WHERE t."paymentStatus" = 'APPROVED'), 0)::bigint AS "incomeCents"
    FROM "Transaction" t
    JOIN "Connector" c ON c."id" = t."connectorId"
    JOIN "ChargePoint" p ON p."id" = c."chargePointId"
    WHERE t."paymentStatus" <> 'CANCELLED'
      AND ${localTs}::date >= ((now() AT TIME ZONE ${TZ})::date - ${days - 1}::int)
      ${filters(filter)}
    GROUP BY 1`;
  const byDay = new Map(rows.map((row) => [row.day, row]));
  const points: DayPoint[] = [];
  const now = Date.now();
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = dayKey(new Date(now - offset * 86_400_000));
    const row = byDay.get(date);
    points.push({ date, energyWh: Number(row?.energyWh ?? 0), sessions: Number(row?.sessions ?? 0), incomeCents: Number(row?.incomeCents ?? 0) });
  }
  return points;
}

export type ChargerRank = { id: string; name: string; chargeBoxId: string; company: string; energyWh: number; sessions: number; incomeCents: number };

export async function chargerRanking(filter: Filter, days: number, limit = 50): Promise<ChargerRank[]> {
  const rows = await prisma.$queryRaw<{ id: string; name: string | null; chargeBoxId: string; company: string; energyWh: bigint; sessions: bigint; incomeCents: bigint }[]>`
    SELECT p."id", p."description" AS name, p."chargeBoxId", co."name" AS company,
           COALESCE(SUM(t."energyWh"), 0)::bigint AS "energyWh",
           COUNT(*)::bigint AS sessions,
           COALESCE(SUM(t."incomeCents") FILTER (WHERE t."paymentStatus" = 'APPROVED'), 0)::bigint AS "incomeCents"
    FROM "Transaction" t
    JOIN "Connector" c ON c."id" = t."connectorId"
    JOIN "ChargePoint" p ON p."id" = c."chargePointId"
    JOIN "Company" co ON co."id" = p."companyId"
    WHERE t."paymentStatus" <> 'CANCELLED'
      AND ${localTs}::date >= ((now() AT TIME ZONE ${TZ})::date - ${days - 1}::int)
      ${filters(filter)}
    GROUP BY p."id", p."description", p."chargeBoxId", co."name"
    ORDER BY "energyWh" DESC
    LIMIT ${limit}`;
  return rows.map((row) => ({
    id: row.id,
    name: row.name || row.chargeBoxId,
    chargeBoxId: row.chargeBoxId,
    company: row.company,
    energyWh: Number(row.energyWh),
    sessions: Number(row.sessions),
    incomeCents: Number(row.incomeCents),
  }));
}

export function totals(points: DayPoint[]) {
  return points.reduce(
    (sum, point) => ({ energyWh: sum.energyWh + point.energyWh, sessions: sum.sessions + point.sessions, incomeCents: sum.incomeCents + point.incomeCents }),
    { energyWh: 0, sessions: 0, incomeCents: 0 },
  );
}

export function shortDate(key: string) {
  const [, month, day] = key.split("-");
  return `${day}/${month}`;
}
