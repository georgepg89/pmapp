import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthorizationError } from "@/lib/authz/permissions";
import { DomainConflictError } from "@/lib/actions/result";
import type { AuthenticatedActor } from "@/lib/auth/session";
import { buildSafeEmailContent } from "@/lib/email/resend";

const mockPrisma = vi.hoisted(() => ({
  task: {
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  taskUpdate: {
    create: vi.fn(),
  },
  notification: {
    findUnique: vi.fn(),
    create: vi.fn(),
  },
  notificationDeliveryLog: {
    findUnique: vi.fn(),
    create: vi.fn(),
  },
  activityLog: {
    create: vi.fn(),
  },
  $transaction: vi.fn(),
}));

vi.mock("@/lib/db/prisma", () => ({
  prisma: mockPrisma,
  nextReferenceNumber: vi.fn().mockResolvedValue("TSK-2026-0001"),
}));

import { postTaskUpdate, reopenCompletedTask } from "@/modules/tasks/service";
import { dispatchDeduplicatedReminder } from "@/modules/notifications/service";

function makeActor(overrides: Partial<AuthenticatedActor> = {}): AuthenticatedActor {
  return {
    sessionId: "sess-1",
    userId: "user-member",
    loginId: "EMP-300",
    email: "emp300@company.local",
    fullName: "Survey Member",
    jobTitle: "Member",
    department: "Ops",
    mustChangePassword: false,
    roles: ["SURVEY_MEMBER"],
    roleIds: ["role-member"],
    permissions: new Set(["task:view", "task:update_progress"]),
    ...overrides,
  };
}

describe("Phase 4 Task Lifecycle & Confidential Notification Security", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.activityLog.create.mockResolvedValue({});
    mockPrisma.$transaction.mockImplementation(async (cb: (tx: typeof mockPrisma) => unknown) =>
      cb(mockPrisma)
    );
  });

  it("blocks direct modification of a COMPLETED task", async () => {
    const member = makeActor();
    mockPrisma.task.findUnique.mockResolvedValue({
      id: "task-done",
      status: "COMPLETED",
      createdById: member.userId,
      confidentiality: "INTERNAL",
      assignments: [{ userId: member.userId }],
      survey: null,
    });

    await expect(
      postTaskUpdate(
        member,
        {
          taskId: "task-done",
          newStatus: "IN_PROGRESS",
          summary: "Trying to alter completed task",
        },
        {}
      )
    ).rejects.toThrowError(DomainConflictError);
  });

  it("denies reopening a completed task without task:reopen permission", async () => {
    const member = makeActor();
    await expect(
      reopenCompletedTask(member, "task-done", "Need changes", {})
    ).rejects.toThrowError(AuthorizationError);
  });

  it("redacts confidential details completely from outbound email notifications", () => {
    const email = buildSafeEmailContent({
      to: "exec@company.local",
      subject: "Secret Acquisition Offer $14.5M",
      bodyText: "Counterparty offered $14.5M for Downtown Parcel 9",
      actionUrl: "/negotiations",
      confidentiality: "HIGHLY_CONFIDENTIAL",
    });

    expect(email.subject).not.toContain("14.5M");
    expect(email.subject).not.toContain("Acquisition");
    expect(email.text).not.toContain("Downtown Parcel 9");
    expect(email.text).toContain("omitted from email notifications");
    expect(email.text).toContain("/negotiations");
  });

  it("skips duplicate reminders when dedupeKey already exists", async () => {
    mockPrisma.notification.findUnique.mockResolvedValue({ id: "existing-notif" });

    const result = await dispatchDeduplicatedReminder({
      recipientId: "u-1",
      recipientEmail: "u1@company.local",
      type: "TASK_OVERDUE",
      title: "Overdue Task",
      message: "Task is overdue",
      entityType: "TASK",
      entityId: "t-1",
      actionUrl: "/tasks/t-1",
      confidentiality: "INTERNAL",
      dedupeKey: "TASK_OVERDUE:t-1:u-1:2026-12-11",
      inAppEnabled: true,
      emailEnabled: true,
    });

    expect(result.created).toBe(false);
    expect(mockPrisma.notification.create).not.toHaveBeenCalled();
  });
});
