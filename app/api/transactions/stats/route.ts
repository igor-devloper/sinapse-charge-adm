import { NextResponse } from "next/server";

import { getUserFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/db";

type Period = "day" | "week" | "month";

type Bucket = {
  startsAt: Date;
  endsAt: Date;
  label: string;
  amountCents: number;
  energyWh: number;
  sessions: number;
};

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(date: Date, days: number) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

function buildBuckets(period: Period, now: Date): Bucket[] {
  const buckets: Bucket[] = [];

  if (period === "day") {
    const dayStart = startOfDay(now);
    for (let hour = 0; hour < 24; hour += 1) {
      const startsAt = new Date(dayStart);
      startsAt.setHours(hour);
      const endsAt = new Date(startsAt);
      endsAt.setHours(hour + 1);
      buckets.push({
        startsAt,
        endsAt,
        label: `${String(hour).padStart(2, "0")}h`,
        amountCents: 0,
        energyWh: 0,
        sessions: 0,
      });
    }
    return buckets;
  }

  if (period === "week") {
    const today = startOfDay(now);
    const monday = addDays(today, -((today.getDay() + 6) % 7));
    const labels = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
    for (let day = 0; day < 7; day += 1) {
      const startsAt = addDays(monday, day);
      buckets.push({
        startsAt,
        endsAt: addDays(startsAt, 1),
        label: labels[day],
        amountCents: 0,
        energyWh: 0,
        sessions: 0,
      });
    }
    return buckets;
  }

  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  for (let day = 1; day <= lastDay; day += 1) {
    const startsAt = new Date(now.getFullYear(), now.getMonth(), day);
    buckets.push({
      startsAt,
      endsAt: addDays(startsAt, 1),
      label: String(day),
      amountCents: 0,
      energyWh: 0,
      sessions: 0,
    });
  }
  return buckets;
}

export async function GET(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) {
    return NextResponse.json(
      { error: "Sessão inválida ou expirada." },
      { status: 401 },
    );
  }

  const period = new URL(request.url).searchParams.get("period") ?? "month";
  if (period !== "day" && period !== "week" && period !== "month") {
    return NextResponse.json(
      { error: "Período inválido. Use day, week ou month." },
      { status: 400 },
    );
  }

  const buckets = buildBuckets(period, new Date());
  const startsAt = buckets[0].startsAt;
  const endsAt = buckets[buckets.length - 1].endsAt;
  const transactions = await prisma.transaction.findMany({
    where: {
      userId: user.id,
      paymentStatus: "APPROVED",
      startTimestamp: { gte: startsAt, lt: endsAt },
    },
    select: {
      startTimestamp: true,
      incomeCents: true,
      energyWh: true,
      connector: {
        select: {
          chargePoint: { select: { id: true, chargeBoxId: true, description: true } },
        },
      },
    },
  });

  const chargers = new Map<
    string,
    { chargerId: string; name: string; sessions: number; amountCents: number }
  >();

  for (const transaction of transactions) {
    const bucket = buckets.find(
      (item) =>
        transaction.startTimestamp >= item.startsAt &&
        transaction.startTimestamp < item.endsAt,
    );
    const amountCents = transaction.incomeCents ?? 0;
    const energyWh = transaction.energyWh ?? 0;
    if (bucket) {
      bucket.amountCents += amountCents;
      bucket.energyWh += energyWh;
      bucket.sessions += 1;
    }

    const chargePoint = transaction.connector.chargePoint;
    const current = chargers.get(chargePoint.id) ?? {
      chargerId: chargePoint.id,
      name: chargePoint.description || chargePoint.chargeBoxId,
      sessions: 0,
      amountCents: 0,
    };
    current.sessions += 1;
    current.amountCents += amountCents;
    chargers.set(chargePoint.id, current);
  }

  return NextResponse.json({
    period,
    range: { startsAt, endsAt },
    totals: {
      amountCents: buckets.reduce((total, item) => total + item.amountCents, 0),
      energyWh: buckets.reduce((total, item) => total + item.energyWh, 0),
      sessions: buckets.reduce((total, item) => total + item.sessions, 0),
    },
    series: buckets.map((item) => ({
      label: item.label,
      startsAt: item.startsAt,
      amountCents: item.amountCents,
      energyWh: item.energyWh,
      sessions: item.sessions,
    })),
    mostUsedChargers: [...chargers.values()]
      .sort((left, right) =>
        right.sessions - left.sessions || right.amountCents - left.amountCents,
      )
      .slice(0, 5),
  });
}
