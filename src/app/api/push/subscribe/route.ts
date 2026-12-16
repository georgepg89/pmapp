import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentActor } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { getVapidPublicKey, isWebPushConfigured } from "@/lib/push/web-push";

export const dynamic = "force-dynamic";

const subscribeSchema = z.object({
  endpoint: z
    .string()
    .url()
    .refine((u) => u.startsWith("https://"), "Push endpoint must use HTTPS"),
  keys: z.object({
    p256dh: z.string().min(10).max(512),
    auth: z.string().min(6).max(256),
  }),
});

const unsubscribeSchema = z.object({
  endpoint: z.string().url(),
});

export async function GET() {
  const actor = await getCurrentActor();
  if (!actor) {
    return NextResponse.json(
      { ok: false, error: { code: "UNAUTHENTICATED", message: "Authentication required." } },
      { status: 401 }
    );
  }

  const subscribedCount = await prisma.pushSubscription.count({
    where: { userId: actor.userId },
  });

  return NextResponse.json({
    ok: true,
    data: {
      configured: isWebPushConfigured(),
      publicKey: getVapidPublicKey(),
      subscribedCount,
    },
  });
}

export async function POST(req: NextRequest) {
  const actor = await getCurrentActor();
  if (!actor) {
    return NextResponse.json(
      { ok: false, error: { code: "UNAUTHENTICATED", message: "Authentication required." } },
      { status: 401 }
    );
  }

  if (!isWebPushConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "NOT_CONFIGURED",
          message: "Mobile push notifications are not yet configured on the server.",
        },
      },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: { code: "INVALID_JSON", message: "Invalid JSON payload." } },
      { status: 400 }
    );
  }

  const parsed = subscribeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message ?? "Invalid push subscription.",
        },
      },
      { status: 400 }
    );
  }

  const userAgent = req.headers.get("user-agent")?.slice(0, 500) ?? null;

  await prisma.pushSubscription.upsert({
    where: { endpoint: parsed.data.endpoint },
    update: {
      userId: actor.userId,
      p256dh: parsed.data.keys.p256dh,
      auth: parsed.data.keys.auth,
      userAgent,
    },
    create: {
      userId: actor.userId,
      endpoint: parsed.data.endpoint,
      p256dh: parsed.data.keys.p256dh,
      auth: parsed.data.keys.auth,
      userAgent,
    },
  });

  return NextResponse.json({ ok: true, data: { subscribed: true } });
}

export async function DELETE(req: NextRequest) {
  const actor = await getCurrentActor();
  if (!actor) {
    return NextResponse.json(
      { ok: false, error: { code: "UNAUTHENTICATED", message: "Authentication required." } },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: { code: "INVALID_JSON", message: "Invalid JSON payload." } },
      { status: 400 }
    );
  }

  const parsed = unsubscribeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: { code: "VALIDATION_ERROR", message: "Invalid endpoint." } },
      { status: 400 }
    );
  }

  await prisma.pushSubscription.deleteMany({
    where: {
      userId: actor.userId,
      endpoint: parsed.data.endpoint,
    },
  });

  return NextResponse.json({ ok: true, data: { unsubscribed: true } });
}
