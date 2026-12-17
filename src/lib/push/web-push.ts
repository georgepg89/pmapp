import * as webpush from "web-push";
import type { ConfidentialityLevel } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export interface PushPayloadInput {
  title: string;
  body: string;
  url: string;
  tag?: string;
  confidentiality?: ConfidentialityLevel;
}

export function getVapidPublicKey(): string | null {
  const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  return key && key.length > 10 ? key : null;
}

export function resolveVapidSubject(): string {
  const raw = process.env.VAPID_SUBJECT?.trim();
  // Apple Push (web.push.apple.com) rejects `.local` email domains in the VAPID `sub` claim.
  if (raw && !raw.endsWith(".local") && (raw.startsWith("mailto:") || raw.startsWith("https://"))) {
    return raw;
  }
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (appUrl && appUrl.startsWith("https://") && !appUrl.includes("localhost")) {
    return appUrl;
  }
  return "https://pmapp-nu.vercel.app";
}

export function isWebPushConfigured(): boolean {
  const pub = getVapidPublicKey();
  const priv = process.env.VAPID_PRIVATE_KEY?.trim();
  return Boolean(pub && priv && priv.length > 10);
}

/**
 * Ensures confidential titles/messages are never leaked to a mobile lock screen.
 */
export function buildSafePushPayload(input: PushPayloadInput): {
  title: string;
  body: string;
  url: string;
  tag: string;
} {
  const isRestricted =
    input.confidentiality === "CONFIDENTIAL" ||
    input.confidentiality === "HIGHLY_CONFIDENTIAL";

  if (isRestricted) {
    return {
      title: "Project Kochi — Confidential Alert",
      body: "A confidential item requires your attention. Open Project Kochi to view.",
      url: input.url || "/notifications",
      tag: input.tag ?? "project-kochi-confidential",
    };
  }

  return {
    title: input.title.slice(0, 120),
    body: input.body.slice(0, 220),
    url: input.url || "/notifications",
    tag: input.tag ?? "project-kochi-alert",
  };
}

/**
 * Dispatches mobile/desktop Web Push alerts to all active devices registered by the given users.
 * Automatically prunes expired/uninstalled subscriptions (HTTP 404/410) and never throws
 * so core database actions (task creation, comments) always succeed cleanly.
 */
export async function sendPushToUsers(
  userIds: string[],
  input: PushPayloadInput
): Promise<{ sent: number; failed: number; skipped: boolean; lastError?: string }> {
  const uniqueUserIds = Array.from(new Set(userIds)).filter(Boolean);
  if (uniqueUserIds.length === 0 || !isWebPushConfigured()) {
    return { sent: 0, failed: 0, skipped: true };
  }

  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY!.trim();
  const subject = resolveVapidSubject();

  webpush.setVapidDetails(subject, publicKey, privateKey);

  const subscriptions = await prisma.pushSubscription.findMany({
    where: {
      userId: { in: uniqueUserIds },
      user: { isActive: true },
    },
    select: {
      id: true,
      userId: true,
      endpoint: true,
      p256dh: true,
      auth: true,
    },
  });

  if (subscriptions.length === 0) {
    return { sent: 0, failed: 0, skipped: false };
  }

  // Compute each recipient's current unread count so the OS app icon badge updates before opening the app
  const unreadByUser = new Map<string, number>();
  try {
    const counts = await prisma.notification.groupBy({
      by: ["recipientId"],
      where: {
        recipientId: { in: uniqueUserIds },
        isRead: false,
      },
      _count: { _all: true },
    });
    for (const row of counts) {
      unreadByUser.set(row.recipientId, row._count._all);
    }
  } catch {
    // Fallback to badgeCount = 1 if count query is unavailable
  }

  const basePayload = buildSafePushPayload(input);
  const staleIds: string[] = [];
  let sent = 0;
  let failed = 0;
  let lastError: string | undefined;

  await Promise.allSettled(
    subscriptions.map(async (sub) => {
      try {
        const badgeCount = Math.max(1, unreadByUser.get(sub.userId) ?? 1);
        const safePayload = JSON.stringify({
          ...basePayload,
          badgeCount,
        });
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.p256dh,
              auth: sub.auth,
            },
          },
          safePayload,
          { TTL: 60 * 60 * 12, urgency: "high" } // 12 hours, high urgency for immediate phone delivery
        );
        sent += 1;
      } catch (err: unknown) {
        failed += 1;
        const statusCode =
          typeof err === "object" && err !== null && "statusCode" in err
            ? Number((err as { statusCode?: number }).statusCode)
            : 0;
        const bodyMsg =
          typeof err === "object" && err !== null && "body" in err
            ? String((err as { body?: unknown }).body ?? "")
            : err instanceof Error
              ? err.message
              : "Push delivery error";
        lastError = statusCode ? `HTTP ${statusCode}: ${bodyMsg.slice(0, 140)}` : bodyMsg.slice(0, 140);
        if (statusCode === 404 || statusCode === 410) {
          staleIds.push(sub.id);
        }
      }
    })
  );

  if (staleIds.length > 0) {
    await prisma.pushSubscription
      .deleteMany({ where: { id: { in: staleIds } } })
      .catch(() => {});
  }

  return { sent, failed, skipped: false, lastError };
}
