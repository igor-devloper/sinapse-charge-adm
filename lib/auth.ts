import "server-only";

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { SESSION_COOKIE_NAME } from "@/lib/auth-constants";

export { SESSION_COOKIE_NAME } from "@/lib/auth-constants";

const SHORT_SESSION_DURATION = 12 * 60 * 60 * 1000;
const LONG_SESSION_DURATION = 30 * 24 * 60 * 60 * 1000;

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

async function findUserByToken(token?: string) {
  if (!token) return null;

  const session = await prisma.authSession.findUnique({
    where: { tokenHash: hashToken(token) },
    select: {
      expiresAt: true,
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          companyId: true,
        },
      },
    },
  });

  if (!session || session.expiresAt <= new Date()) return null;

  return session.user;
}

function safeTextEqual(left: string, right: string) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);

  return (
    leftBuffer.length === rightBuffer.length &&
    timingSafeEqual(leftBuffer, rightBuffer)
  );
}

export async function createSession(userId: string, keepConnected: boolean) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(
    Date.now() +
      (keepConnected ? LONG_SESSION_DURATION : SHORT_SESSION_DURATION),
  );

  await prisma.$transaction([
    prisma.authSession.deleteMany({
      where: { expiresAt: { lte: new Date() } },
    }),
    prisma.authSession.create({
      data: {
        tokenHash: hashToken(token),
        userId,
        expiresAt,
      },
    }),
  ]);

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });

  return { token, expiresAt };
}

export const getCurrentUser = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  return findUserByToken(token);
});

function tokenFromRequest(request: Request) {
  const authorization = request.headers.get("authorization");
  const bearerToken = authorization?.startsWith("Bearer ")
    ? authorization.slice(7).trim()
    : undefined;
  const cookieHeader = request.headers.get("cookie") ?? "";
  const token = cookieHeader
    .split(";")
    .map((part) => part.trim().split("="))
    .find(([name]) => name === SESSION_COOKIE_NAME)
    ?.slice(1)
    .join("=");

  return bearerToken || (token ? decodeURIComponent(token) : undefined);
}

export async function getUserFromRequest(request: Request) {
  return findUserByToken(tokenFromRequest(request));
}

// Encerra todas as sessões do usuário, exceto a que fez esta requisição.
export async function revokeOtherSessions(request: Request, userId: string) {
  const token = tokenFromRequest(request);
  await prisma.authSession.deleteMany({
    where: {
      userId,
      ...(token ? { tokenHash: { not: hashToken(token) } } : {}),
    },
  });
}

export async function deleteSessionFromRequest(request: Request) {
  const authorization = request.headers.get("authorization");
  const bearerToken = authorization?.startsWith("Bearer ")
    ? authorization.slice(7).trim()
    : undefined;

  if (bearerToken) {
    await prisma.authSession.deleteMany({
      where: { tokenHash: hashToken(bearerToken) },
    });
    return;
  }

  await deleteCurrentSession();
}

export async function requireUser() {
  const user = await getCurrentUser();

  if (!user) redirect("/login");

  return user;
}

export async function deleteCurrentSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (token) {
    await prisma.authSession.deleteMany({
      where: { tokenHash: hashToken(token) },
    });
  }

  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function bootstrapInitialAdmin(email: string, password: string) {
  const configuredEmail = process.env.INITIAL_ADMIN_EMAIL?.trim().toLowerCase();
  const configuredPassword = process.env.INITIAL_ADMIN_PASSWORD || "";

  if (
    !configuredEmail ||
    configuredPassword.length < 8 ||
    !safeTextEqual(email, configuredEmail) ||
    !safeTextEqual(password, configuredPassword)
  ) {
    return null;
  }

  if ((await prisma.user.count()) !== 0) return null;

  return prisma.user.create({
    data: {
      name: process.env.INITIAL_ADMIN_NAME?.trim() || "Administrador Sinapse",
      email: configuredEmail,
      passwordHash: await hashPassword(configuredPassword),
      role: "PLATFORM_ADMIN",
    },
  });
}
