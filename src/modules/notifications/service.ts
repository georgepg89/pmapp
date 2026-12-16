import { ConfidentialityLevel } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { AuthenticatedActor } from "@/lib/auth/session";
import { sendTransactionalEmail } from "@/lib/email/resend";
import { APP_CONFIG_DEFAULTS } from "@/lib/config/env";

export async function listUserNotifications(actor: AuthenticatedActor) {
  return prisma.notification.findMany({
    where: { recipientId: actor.userId },
    orderBy: [{ isRead: "asc" }, { createdAt: "desc" }],
    take: 60,
  });
}

export async function getUnreadNotificationsSummary(
  actor: AuthenticatedActor,
  limit = 10
) {
  const [unreadCount, items] = await Promise.all([
    prisma.notification.count({
      where: { recipientId: actor.userId, isRead: false },
    }),
    prisma.notification.findMany({
      where: { recipientId: actor.userId, isRead: false },
      orderBy: { createdAt: "desc" },
      take: limit,
      select: {
        id: true,
        type: true,
        title: true,
        message: true,
        actionUrl: true,
        createdAt: true,
      },
    }),
  ]);

  return {
    unreadCount,
    items: items.map((n) => ({
      id: n.id,
      type: n.type,
      title: n.title,
      message: n.message,
      actionUrl: n.actionUrl,
      createdAt: n.createdAt.toISOString(),
    })),
  };
}

export async function markNotificationRead(
  actor: AuthenticatedActor,
  notificationId: string
) {
  await prisma.notification.updateMany({
    where: { id: notificationId, recipientId: actor.userId, isRead: false },
    data: { isRead: true, readAt: new Date() },
  });
}

export async function markAllNotificationsRead(actor: AuthenticatedActor) {
  await prisma.notification.updateMany({
    where: { recipientId: actor.userId, isRead: false },
    data: { isRead: true, readAt: new Date() },
  });
}

export async function getOrCreateNotificationPreference(
  actor: AuthenticatedActor
) {
  return prisma.notificationPreference.upsert({
    where: { userId: actor.userId },
    update: {},
    create: { userId: actor.userId },
  });
}

export async function updateNotificationPreference(
  actor: AuthenticatedActor,
  input: {
    inAppEnabled: boolean;
    emailEnabled: boolean;
    dueSoonDaysBefore: number;
    staleTaskDays: number;
    digestEnabled: boolean;
  }
) {
  return prisma.notificationPreference.upsert({
    where: { userId: actor.userId },
    update: input,
    create: { userId: actor.userId, ...input },
  });
}

/**
 * Enqueues an in-app notification + email delivery record safely using dedupeKey.
 * Prevents duplicate reminders and automatically redacts confidential payloads.
 */
export async function dispatchDeduplicatedReminder(params: {
  recipientId: string;
  recipientEmail: string;
  type: string;
  title: string;
  message: string;
  entityType: string;
  entityId: string;
  actionUrl: string;
  confidentiality: ConfidentialityLevel;
  dedupeKey: string;
  inAppEnabled: boolean;
  emailEnabled: boolean;
}): Promise<{ created: boolean; emailSent: boolean }> {
  const existing = await prisma.notification.findUnique({
    where: { dedupeKey: params.dedupeKey },
    select: { id: true },
  });

  if (existing) {
    return { created: false, emailSent: false };
  }

  const isRestricted =
    params.confidentiality === "CONFIDENTIAL" ||
    params.confidentiality === "HIGHLY_CONFIDENTIAL";

  const safeTitle = isRestricted
    ? "Confidential follow-up reminder"
    : params.title;
  const safeMessage = isRestricted
    ? "A confidential item requires your review or follow-up."
    : params.message;

  let notificationId: string | null = null;
  if (params.inAppEnabled) {
    const created = await prisma.notification.create({
      data: {
        recipientId: params.recipientId,
        type: params.type,
        title: safeTitle,
        message: safeMessage,
        entityType: params.entityType,
        entityId: params.entityId,
        actionUrl: params.actionUrl,
        dedupeKey: params.dedupeKey,
      },
      select: { id: true },
    });
    notificationId = created.id;
  }

  let emailSent = false;
  if (params.emailEnabled) {
    const emailDedupe = `email:${params.dedupeKey}`;
    const existingLog = await prisma.notificationDeliveryLog.findUnique({
      where: { dedupeKey: emailDedupe },
      select: { id: true },
    });

    if (!existingLog) {
      const result = await sendTransactionalEmail({
        to: params.recipientEmail,
        subject: params.title,
        bodyText: params.message,
        actionUrl: params.actionUrl,
        confidentiality: params.confidentiality,
      });

      emailSent = result.sent;
      await prisma.notificationDeliveryLog.create({
        data: {
          notificationId,
          recipientId: params.recipientId,
          channel: "EMAIL",
          status: result.sent ? "SENT" : "FAILED",
          providerMessageId: result.providerMessageId ?? null,
          attemptCount: 1,
          lastError: result.error ?? null,
          nextRetryAt: result.sent
            ? null
            : new Date(Date.now() + 30 * 60 * 1000),
          dedupeKey: emailDedupe,
          sentAt: result.sent ? new Date() : null,
        },
      });
    }
  }

  return { created: true, emailSent };
}

/**
 * Scheduled scanner triggered by Vercel Cron (/api/cron/reminders).
 * Checks due today, upcoming, overdue, stale tasks, pending cost approvals, and negotiation follow-ups.
 */
export async function runScheduledReminderScan(now: Date = new Date()) {
  const dayKey = now.toISOString().slice(0, 10);
  const startOfToday = new Date(`${dayKey}T00:00:00.000Z`);
  const endOfToday = new Date(`${dayKey}T23:59:59.999Z`);
  const dueSoonCutoff = new Date(
    now.getTime() + APP_CONFIG_DEFAULTS.dueSoonDays * 24 * 60 * 60 * 1000
  );
  const staleCutoff = new Date(
    now.getTime() - APP_CONFIG_DEFAULTS.staleTaskDays * 24 * 60 * 60 * 1000
  );

  let dispatched = 0;

  // 1. Active Tasks (due today, upcoming, overdue, stale)
  const activeTasks = await prisma.task.findMany({
    where: {
      archivedAt: null,
      status: { notIn: ["COMPLETED", "CANCELLED"] },
    },
    include: {
      assignments: {
        include: {
          user: {
            select: {
              id: true,
              email: true,
              isActive: true,
              notificationPreference: true,
            },
          },
        },
      },
    },
  });

  for (const task of activeTasks) {
    const reasons: Array<{ type: string; title: string; message: string }> = [];

    if (task.dueDate) {
      if (task.dueDate < startOfToday) {
        reasons.push({
          type: "TASK_OVERDUE",
          title: `Overdue task: ${task.referenceNo}`,
          message: `Task "${task.title}" was due on ${task.dueDate.toISOString().slice(0, 10)}.`,
        });
      } else if (task.dueDate >= startOfToday && task.dueDate <= endOfToday) {
        reasons.push({
          type: "TASK_DUE_TODAY",
          title: `Task due today: ${task.referenceNo}`,
          message: `Task "${task.title}" is due today.`,
        });
      } else if (task.dueDate <= dueSoonCutoff) {
        reasons.push({
          type: "TASK_DUE_SOON",
          title: `Upcoming task deadline: ${task.referenceNo}`,
          message: `Task "${task.title}" is due on ${task.dueDate.toISOString().slice(0, 10)}.`,
        });
      }
    }

    if (task.updatedAt < staleCutoff) {
      reasons.push({
        type: "TASK_STALE",
        title: `Task needs progress update: ${task.referenceNo}`,
        message: `Task "${task.title}" has had no recorded updates in over ${APP_CONFIG_DEFAULTS.staleTaskDays} days.`,
      });
    }

    for (const reason of reasons) {
      for (const assignment of task.assignments) {
        if (!assignment.user.isActive) continue;
        const pref = assignment.user.notificationPreference;
        const res = await dispatchDeduplicatedReminder({
          recipientId: assignment.user.id,
          recipientEmail: assignment.user.email,
          type: reason.type,
          title: reason.title,
          message: reason.message,
          entityType: "TASK",
          entityId: task.id,
          actionUrl: `/tasks/${task.id}`,
          confidentiality: task.confidentiality,
          dedupeKey: `${reason.type}:${task.id}:${assignment.user.id}:${dayKey}`,
          inAppEnabled: pref?.inAppEnabled ?? true,
          emailEnabled: pref?.emailEnabled ?? true,
        });
        if (res.created) dispatched += 1;
      }
    }
  }

  // 2. Pending Cost Approvals
  const pendingCosts = await prisma.costEstimateVersion.findMany({
    where: { status: "SUBMITTED" },
    include: {
      estimate: {
        include: {
          survey: {
            select: {
              id: true,
              referenceNo: true,
              owner: {
                select: {
                  id: true,
                  email: true,
                  isActive: true,
                  notificationPreference: true,
                },
              },
            },
          },
        },
      },
    },
  });

  for (const version of pendingCosts) {
    const owner = version.estimate.survey.owner;
    if (!owner.isActive) continue;
    const pref = owner.notificationPreference;
    const res = await dispatchDeduplicatedReminder({
      recipientId: owner.id,
      recipientEmail: owner.email,
      type: "COST_APPROVAL_PENDING",
      title: `Pending cost approval (${version.estimate.survey.referenceNo})`,
      message: `Cost estimate "${version.estimate.title}" v${version.versionNumber} is awaiting approval.`,
      entityType: "COST_ESTIMATE",
      entityId: version.estimate.id,
      actionUrl: "/costs",
      confidentiality: version.estimate.confidentiality,
      dedupeKey: `COST_APPROVAL:${version.id}:${owner.id}:${dayKey}`,
      inAppEnabled: pref?.inAppEnabled ?? true,
      emailEnabled: pref?.emailEnabled ?? true,
    });
    if (res.created) dispatched += 1;
  }

  // 3. Negotiation Follow-up Dates Due Today or Overdue
  const followUps = await prisma.negotiationEntry.findMany({
    where: {
      followUpDate: { lte: endOfToday },
      stage: { notIn: ["AGREED", "REJECTED", "CLOSED"] },
      thread: { deletedAt: null },
    },
    include: {
      createdBy: {
        select: {
          id: true,
          email: true,
          isActive: true,
          notificationPreference: true,
        },
      },
      thread: { select: { id: true, title: true } },
    },
  });

  for (const entry of followUps) {
    if (!entry.createdBy.isActive) continue;
    const pref = entry.createdBy.notificationPreference;
    const res = await dispatchDeduplicatedReminder({
      recipientId: entry.createdBy.id,
      recipientEmail: entry.createdBy.email,
      type: "NEGOTIATION_FOLLOWUP",
      title: `Negotiation follow-up due`,
      message: `Scheduled follow-up for "${entry.thread.title}" (${entry.subject}).`,
      entityType: "NEGOTIATION_ENTRY",
      entityId: entry.id,
      actionUrl: "/negotiations",
      confidentiality: entry.confidentiality,
      dedupeKey: `NEG_FOLLOWUP:${entry.id}:${entry.createdBy.id}:${dayKey}`,
      inAppEnabled: pref?.inAppEnabled ?? true,
      emailEnabled: pref?.emailEnabled ?? true,
    });
    if (res.created) dispatched += 1;
  }

  // 4. Retry up to 25 previously failed email deliveries safely
  const retryQueue = await prisma.notificationDeliveryLog.findMany({
    where: {
      channel: "EMAIL",
      status: "FAILED",
      attemptCount: { lt: 4 },
      nextRetryAt: { lte: now },
    },
    take: 25,
    include: {
      recipient: { select: { email: true, isActive: true } },
      notification: true,
    },
  });

  let retriedSuccess = 0;
  for (const log of retryQueue) {
    if (!log.recipient.isActive || !log.notification) continue;
    const res = await sendTransactionalEmail({
      to: log.recipient.email,
      subject: log.notification.title,
      bodyText: log.notification.message,
      actionUrl: log.notification.actionUrl,
      confidentiality: "CONFIDENTIAL", // Safe fallback during retry
    });
    const nextAttempt = log.attemptCount + 1;
    await prisma.notificationDeliveryLog.update({
      where: { id: log.id },
      data: {
        status: res.sent ? "SENT" : "FAILED",
        attemptCount: nextAttempt,
        providerMessageId: res.providerMessageId ?? log.providerMessageId,
        lastError: res.error ?? null,
        sentAt: res.sent ? now : null,
        nextRetryAt: res.sent
          ? null
          : new Date(now.getTime() + nextAttempt * 30 * 60 * 1000),
      },
    });
    if (res.sent) retriedSuccess += 1;
  }

  return { dispatched, retriedSuccess };
}
