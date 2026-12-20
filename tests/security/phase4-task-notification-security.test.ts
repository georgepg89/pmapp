import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthorizationError } from "@/lib/authz/permissions";
import { DomainConflictError } from "@/lib/actions/result";
import type { AuthenticatedActor } from "@/lib/auth/session";
import { buildSafeEmailContent } from "@/lib/email/resend";
import { buildSafePushPayload } from "@/lib/push/web-push";

const mockPrisma = vi.hoisted(() => ({
  user: {
    findMany: vi.fn(),
  },
  task: {
    create: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  taskAssignment: {
    createMany: vi.fn(),
  },
  taskUpdate: {
    create: vi.fn(),
  },
  taskComment: {
    create: vi.fn(),
  },
  notification: {
    findUnique: vi.fn(),
    create: vi.fn(),
    createMany: vi.fn(),
    deleteMany: vi.fn(),
  },
  notificationDeliveryLog: {
    findUnique: vi.fn(),
    create: vi.fn(),
  },
  pushSubscription: {
    findMany: vi.fn(),
    deleteMany: vi.fn(),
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

import {
  addTaskComment,
  createTask,
  deleteTask,
  postTaskUpdate,
  reopenCompletedTask,
} from "@/modules/tasks/service";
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
    mockPrisma.user.findMany.mockResolvedValue([]);
    mockPrisma.notification.createMany.mockResolvedValue({ count: 0 });
    mockPrisma.notification.deleteMany.mockResolvedValue({ count: 0 });
    mockPrisma.task.delete.mockResolvedValue({});
    mockPrisma.taskAssignment.createMany.mockResolvedValue({ count: 0 });
    mockPrisma.pushSubscription.findMany.mockResolvedValue([]);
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

  it("denies reopening a completed task for users who are neither ADMIN nor the task creator", async () => {
    const member = makeActor({ userId: "user-other", roles: ["ICC"] });
    mockPrisma.task.findUnique.mockResolvedValue({
      id: "task-done",
      status: "COMPLETED",
      createdById: "user-creator",
      confidentiality: "INTERNAL",
      assignments: [{ userId: "user-other" }],
      survey: null,
    });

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

  it("notifies assigned users immediately when a task is created", async () => {
    const iccActor = makeActor({
      userId: "user-icc",
      roles: ["ICC"],
      permissions: new Set(["task:create", "task:assign", "task:view"]),
    });

    mockPrisma.task.create.mockResolvedValue({
      id: "task-new-1",
      referenceNo: "TSK-2026-0001",
      title: "Coordinate Bolgatty Parking Plan",
      confidentiality: "INTERNAL",
    });

    await createTask(
      iccActor,
      {
        title: "Coordinate Bolgatty Parking Plan",
        priority: "HIGH",
        confidentiality: "INTERNAL",
        assigneeIds: ["user-cn-1", "user-rc-1"],
      },
      {}
    );

    expect(mockPrisma.notification.createMany).toHaveBeenCalledTimes(1);
    const callArg = mockPrisma.notification.createMany.mock.calls[0]![0] as {
      data: Array<{ recipientId: string; type: string; actionUrl: string }>;
    };
    expect(callArg.data).toHaveLength(2);
    expect(callArg.data.map((n) => n.recipientId)).toEqual(["user-cn-1", "user-rc-1"]);
    expect(callArg.data[0]?.type).toBe("TASK_ASSIGNED");
    expect(callArg.data[0]?.actionUrl).toBe("/tasks/task-new-1");
  });

  it("alerts ICC, ICCA, and ADMIN when an assigned user posts a task query", async () => {
    const assignee = makeActor({
      userId: "user-cn-1",
      fullName: "Arun CN",
      roles: ["CN"],
      permissions: new Set(["task:view", "task:update_progress"]),
    });

    mockPrisma.task.findUnique.mockResolvedValue({
      id: "task-q-1",
      referenceNo: "TSK-2026-0009",
      title: "Book 300 Hotel Rooms at Marine Drive",
      status: "IN_PROGRESS",
      createdById: "user-admin",
      confidentiality: "INTERNAL",
      assignments: [{ userId: "user-cn-1" }],
      survey: null,
    });

    mockPrisma.taskComment.create.mockResolvedValue({
      id: "comment-1",
      taskId: "task-q-1",
      body: "Hotel asks for 30% advance today. Please advise.",
      isClarificationRequest: true,
    });

    mockPrisma.user.findMany.mockResolvedValue([
      { id: "user-icc-1" },
      { id: "user-icca-1" },
      { id: "user-admin" },
    ]);

    await addTaskComment(
      assignee,
      {
        taskId: "task-q-1",
        body: "Hotel asks for 30% advance today. Please advise.",
        isClarificationRequest: true,
        confidentiality: "INTERNAL",
      },
      {}
    );

    expect(mockPrisma.notification.createMany).toHaveBeenCalledTimes(1);
    const createdNotifs = (
      mockPrisma.notification.createMany.mock.calls[0]![0] as {
        data: Array<{ recipientId: string; type: string; title: string; message: string }>;
      }
    ).data;
    const recipientIds = createdNotifs.map((n) => n.recipientId);
    expect(recipientIds).toContain("user-icc-1");
    expect(recipientIds).toContain("user-icca-1");
    expect(recipientIds).toContain("user-admin");
    expect(recipientIds).not.toContain("user-cn-1");
    expect(createdNotifs[0]?.type).toBe("TASK_QUERY_ALERT");
    expect(createdNotifs[0]?.title).toContain("TSK-2026-0009");
    expect(createdNotifs[0]?.message).toContain("30% advance");
  });

  it("redacts confidential task query text from ICC/ICCA alert payload", async () => {
    const assignee = makeActor({
      userId: "user-cn-1",
      fullName: "Arun CN",
      roles: ["CN"],
      permissions: new Set(["task:view", "task:update_progress"]),
    });

    mockPrisma.task.findUnique.mockResolvedValue({
      id: "task-sec-1",
      referenceNo: "TSK-2026-0010",
      title: "VIP Keynote Fee Negotiation",
      status: "IN_PROGRESS",
      createdById: "user-admin",
      confidentiality: "CONFIDENTIAL",
      assignments: [{ userId: "user-cn-1" }],
      survey: null,
    });

    mockPrisma.taskComment.create.mockResolvedValue({
      id: "comment-sec-1",
      taskId: "task-sec-1",
      body: "Secret speaker fee is INR 45 Lakhs",
      isClarificationRequest: true,
    });

    mockPrisma.user.findMany.mockResolvedValue([{ id: "user-icc-1" }, { id: "user-icca-1" }]);

    await addTaskComment(
      assignee,
      {
        taskId: "task-sec-1",
        body: "Secret speaker fee is INR 45 Lakhs",
        isClarificationRequest: true,
        confidentiality: "CONFIDENTIAL",
      },
      {}
    );

    const createdNotifs = (
      mockPrisma.notification.createMany.mock.calls[0]![0] as {
        data: Array<{ title: string; message: string }>;
      }
    ).data;
    expect(createdNotifs[0]?.title).not.toContain("VIP Keynote");
    expect(createdNotifs[0]?.message).not.toContain("45 Lakhs");
    expect(createdNotifs[0]?.message).toContain("confidential task");
  });

  it("redacts confidential task details from mobile Web Push lock-screen payloads", () => {
    const push = buildSafePushPayload({
      title: "Secret Venue Bid INR 90 Lakhs",
      body: "Confidential counteroffer received from Bolgatty Palace",
      url: "/tasks/task-sec-1",
      confidentiality: "HIGHLY_CONFIDENTIAL",
    });

    expect(push.title).not.toContain("90 Lakhs");
    expect(push.body).not.toContain("Bolgatty");
    expect(push.title).toContain("Confidential Alert");
    expect(push.url).toBe("/tasks/task-sec-1");
  });

  it("allows ADMIN or the task creator to delete an unwanted task with audit trail", async () => {
    const adminActor = makeActor({
      userId: "user-admin",
      roles: ["SUPER_ADMIN"],
      permissions: new Set(["task:view", "task:create"]),
    });

    mockPrisma.task.findUnique.mockResolvedValue({
      id: "task-unwanted",
      referenceNo: "TSK-2026-0042",
      title: "Duplicate test task",
      status: "OPEN",
      surveyId: "survey-1",
      createdById: "user-other",
      confidentiality: "INTERNAL",
      assignments: [],
      survey: null,
    });

    const deleted = await deleteTask(adminActor, "task-unwanted", {});

    expect(deleted).toEqual({
      id: "task-unwanted",
      referenceNo: "TSK-2026-0042",
      surveyId: "survey-1",
    });
    expect(mockPrisma.notification.deleteMany).toHaveBeenCalledWith({
      where: { entityType: "TASK", entityId: "task-unwanted" },
    });
    expect(mockPrisma.task.delete).toHaveBeenCalledWith({
      where: { id: "task-unwanted" },
    });
    expect(mockPrisma.activityLog.create).toHaveBeenCalledTimes(1);
  });

  it("blocks non-creator non-ADMIN users (even ICC) from deleting another user's task", async () => {
    const member = makeActor({
      userId: "user-icc-2",
      roles: ["ICC"],
      permissions: new Set(["task:view", "task:update_progress", "task:archive"]),
    });

    mockPrisma.task.findUnique.mockResolvedValue({
      id: "task-protected",
      referenceNo: "TSK-2026-0043",
      title: "Important Venue Task",
      status: "ASSIGNED",
      surveyId: null,
      createdById: "user-creator",
      confidentiality: "INTERNAL",
      assignments: [{ userId: "user-icc-2" }],
      survey: null,
    });

    await expect(deleteTask(member, "task-protected", {})).rejects.toThrowError(
      AuthorizationError
    );
    expect(mockPrisma.task.delete).not.toHaveBeenCalled();
  });
});
