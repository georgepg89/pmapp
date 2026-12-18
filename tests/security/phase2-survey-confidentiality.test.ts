import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthorizationError } from "@/lib/authz/permissions";
import { DomainConflictError } from "@/lib/actions/result";
import type { AuthenticatedActor } from "@/lib/auth/session";

const mockPrisma = vi.hoisted(() => ({
  survey: {
    findFirst: vi.fn(),
    update: vi.fn(),
  },
  surveyChecklistResponse: {
    count: vi.fn(),
  },
  confidentialAccessGrant: {
    findFirst: vi.fn(),
    findMany: vi.fn(),
  },
  attachment: {
    findFirst: vi.fn(),
  },
  activityLog: {
    create: vi.fn(),
    findMany: vi.fn(),
  },
  $transaction: vi.fn(),
}));

vi.mock("@/lib/db/prisma", () => ({
  prisma: mockPrisma,
  nextReferenceNumber: vi.fn().mockResolvedValue("SRV-2026-0001"),
}));

import {
  assertCanAccessSurvey,
  deleteSurvey,
  getSurveyProfile,
  updateSurvey,
} from "@/modules/surveys/service";
import { downloadPrivateAttachment } from "@/modules/attachments/service";

function makeActor(overrides: Partial<AuthenticatedActor> = {}): AuthenticatedActor {
  return {
    sessionId: "sess-1",
    userId: "user-normal",
    loginId: "EMP-200",
    email: "emp200@company.local",
    fullName: "Field Member",
    jobTitle: "Engineer",
    department: "Ops",
    mustChangePassword: false,
    roles: ["SURVEY_MEMBER"],
    roleIds: ["role-member"],
    permissions: new Set([
      "survey:view",
      "survey:edit",
      "survey:approve",
      "attachment:download",
    ]),
    ...overrides,
  };
}

describe("Phase 2 Survey Confidentiality, IDOR & Attachment ACLs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.activityLog.create.mockResolvedValue({});
    mockPrisma.activityLog.findMany.mockResolvedValue([]);
    mockPrisma.confidentialAccessGrant.findMany.mockResolvedValue([]);
    mockPrisma.$transaction.mockImplementation(async (cb: (tx: typeof mockPrisma) => unknown) =>
      cb(mockPrisma)
    );
  });

  it("denies access to HIGHLY_CONFIDENTIAL survey without explicit grant (IDOR protection)", async () => {
    const member = makeActor();
    mockPrisma.survey.findFirst.mockResolvedValue({
      id: "survey-hc",
      ownerId: "owner-other",
      createdById: "owner-other",
      confidentiality: "HIGHLY_CONFIDENTIAL",
      assignments: [{ userId: member.userId }],
    });
    mockPrisma.confidentialAccessGrant.findFirst.mockResolvedValue(null);

    await expect(assertCanAccessSurvey(member, "survey-hc", "view")).rejects.toThrowError(
      AuthorizationError
    );
  });

  it("allows access to CONFIDENTIAL survey when user holds an active ConfidentialAccessGrant", async () => {
    const member = makeActor();
    mockPrisma.survey.findFirst.mockResolvedValue({
      id: "survey-conf",
      ownerId: "owner-other",
      createdById: "owner-other",
      confidentiality: "CONFIDENTIAL",
      assignments: [{ userId: member.userId }],
    });
    mockPrisma.confidentialAccessGrant.findFirst.mockResolvedValue({ id: "grant-1" });

    const survey = await assertCanAccessSurvey(member, "survey-conf", "view");
    expect(survey.id).toBe("survey-conf");
  });

  it("filters confidential notes and attachments out of getSurveyProfile for unauthorized viewers", async () => {
    const member = makeActor();
    mockPrisma.survey.findFirst.mockResolvedValue({
      id: "survey-pub",
      referenceNo: "SRV-2026-0001",
      ownerId: "owner-other",
      createdById: "owner-other",
      confidentiality: "GENERAL",
      assignments: [{ userId: member.userId }],
      owner: { id: "owner-other", loginId: "PM-1", fullName: "PM", email: "pm@local" },
      createdBy: { id: "owner-other", loginId: "PM-1", fullName: "PM" },
      updatedBy: null,
      checklistResponses: [],
      observations: [
        {
          id: "obs-public",
          type: "ADVANTAGE",
          title: "Good highway access",
          content: "Direct ramp",
          confidentiality: "GENERAL",
          authorId: "owner-other",
          author: { id: "owner-other", fullName: "PM", loginId: "PM-1" },
          createdAt: new Date(),
        },
        {
          id: "obs-secret",
          type: "RISK",
          title: "Secret acquisition term",
          content: "Sensitive info",
          confidentiality: "HIGHLY_CONFIDENTIAL",
          authorId: "owner-other",
          author: { id: "owner-other", fullName: "PM", loginId: "PM-1" },
          createdAt: new Date(),
        },
      ],
      researchFindings: [],
      attachments: [
        {
          id: "att-secret",
          fileName: "board-memo.pdf",
          confidentiality: "CONFIDENTIAL",
          uploadedById: "owner-other",
          uploadedBy: { id: "owner-other", fullName: "PM", loginId: "PM-1" },
          createdAt: new Date(),
        },
      ],
      costEstimates: [],
      negotiationThreads: [],
      tasks: [],
      milestones: [],
    });

    mockPrisma.confidentialAccessGrant.findFirst.mockResolvedValue(null);

    const profile = await getSurveyProfile(member, "survey-pub");
    expect(profile.observations).toHaveLength(1);
    expect(profile.observations[0]?.id).toBe("obs-public");
    expect(profile.attachments).toHaveLength(0);
  });

  it("denies downloading a CONFIDENTIAL attachment without authorization", async () => {
    const member = makeActor();
    mockPrisma.attachment.findFirst.mockResolvedValue({
      id: "att-1",
      entityType: "SURVEY",
      entityId: "survey-1",
      fileName: "secret.pdf",
      mimeType: "application/pdf",
      storageKey: "private/key",
      confidentiality: "CONFIDENTIAL",
      uploadedById: "other-user",
    });
    mockPrisma.confidentialAccessGrant.findFirst.mockResolvedValue(null);

    await expect(downloadPrivateAttachment(member, "att-1", {})).rejects.toThrowError(
      AuthorizationError
    );
  });

  it("blocks survey approval when mandatory checklist items remain pending", async () => {
    const pm = makeActor({
      roles: ["PROJECT_MANAGER"],
      permissions: new Set(["survey:view", "survey:edit", "survey:approve"]),
    });

    mockPrisma.survey.findFirst.mockResolvedValue({
      id: "survey-1",
      ownerId: pm.userId,
      createdById: pm.userId,
      status: "IN_PROGRESS",
      priority: "MEDIUM",
      confidentiality: "INTERNAL",
      assignments: [],
    });
    mockPrisma.surveyChecklistResponse.count.mockResolvedValue(2);

    await expect(
      updateSurvey(
        pm,
        {
          surveyId: "survey-1",
          title: "Site A",
          locationName: "Loc A",
          address: "123 Main St",
          city: "Austin",
          country: "USA",
          surveyDate: new Date(),
          ownerId: pm.userId,
          status: "APPROVED",
          priority: "MEDIUM",
          confidentiality: "INTERNAL",
        },
        {}
      )
    ).rejects.toThrowError(DomainConflictError);
  });

  it("denies deleting another user's venue without survey:delete or ICC/ICCA/ADMIN role, and allows ICC/ADMIN soft-delete", async () => {
    const regularMember = makeActor({
      userId: "user-regular",
      roles: ["RCA"],
      permissions: new Set(["survey:view", "survey:edit"]),
    });

    mockPrisma.survey.findFirst.mockResolvedValue({
      id: "survey-drop",
      referenceNo: "SRV-2026-0007",
      title: "Unselected Venue",
      ownerId: "owner-other",
      createdById: "owner-other",
      confidentiality: "INTERNAL",
      assignments: [{ userId: "user-regular" }],
    });

    await expect(deleteSurvey(regularMember, "survey-drop", {})).rejects.toThrowError(
      AuthorizationError
    );

    const iccLeader = makeActor({
      userId: "user-icc",
      roles: ["ICC"],
      permissions: new Set(["survey:view", "survey:edit"]),
    });

    mockPrisma.survey.update.mockResolvedValue({});
    await deleteSurvey(iccLeader, "survey-drop", {});

    expect(mockPrisma.survey.update).toHaveBeenCalledTimes(1);
    const updateArg = mockPrisma.survey.update.mock.calls[0]![0] as {
      data: { deletedAt: Date };
    };
    expect(updateArg.data.deletedAt).toBeInstanceOf(Date);
  });
});
