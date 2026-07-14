import { NextResponse } from "next/server";

import { bootstrapInitialAdmin, createSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { verifyPassword } from "@/lib/password";

type LoginBody = {
  email?: unknown;
  password?: unknown;
  keepConnected?: unknown;
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as LoginBody;
    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const keepConnected = body.keepConnected === true;

    if (!email || !email.includes("@") || !password) {
      return NextResponse.json(
        { error: "Informe seu e-mail e sua senha para entrar." },
        { status: 400 },
      );
    }

    let user = await prisma.user.findUnique({ where: { email } });

    if (!user) {
      user = await bootstrapInitialAdmin(email, password);
    }

    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      return NextResponse.json(
        {
          error:
            "E-mail ou senha incorretos. Confira os dados e tente novamente.",
        },
        { status: 401 },
      );
    }

    const session = await createSession(user.id, keepConnected);

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      token: session.token,
      expiresAt: session.expiresAt.toISOString(),
    });
  } catch (error) {
    console.error("POST /api/auth/login", error);
    return NextResponse.json(
      { error: "Não foi possível entrar agora. Tente novamente." },
      { status: 500 },
    );
  }
}
