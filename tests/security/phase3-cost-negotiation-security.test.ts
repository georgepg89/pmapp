import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";
import { AuthorizationError } from "@/lib/authz/permissions";
import { DomainConflictError } from "@/lib/actions/result";
import type { AuthenticatedActor } from "@/lib/auth/session";

const mockPrisma = vi.hoisted(() => ({
  costEstimateVersion: {
    findUnique: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  },
  costEstimate: {
    update: vi.fn(),
  },
  confidentialAccessGrant: {
    findFirst: vi.fn(),
  },
  negotiationEntry: {
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  negotiationEntryRevision: {
    findFirst: vi.fn(),
    create: vi.fn(),
  },
  negotiationThread: {
    update: vi.fn(),
  },
  activityLog: {
    create: vi.fn(),
  },
  $transaction: vi.fn(),
}));

vi.mock("@/lib/db/prisma", () => ({
  prisma: mockPrisma,
}));

import {
  getAuthorizedCostVersion,
  reviewCostVersion,
  upsertCostLineItem,
} from "@/modules/costs/service";
import { editNegotiationEntry } from "@/modules/negotiations/service";

function makeActor(overrides: Partial<AuthenticatedActor> = {}): AuthenticatedActor {
  return {
    sessionId: "sess-1",
    userId: "user-1",
    loginId: "FIN-01",
    email: "fin@company.local",
    fullName: "Finance Analyst",
    jobTitle: "Analyst",
    department: "Finance",
    mustChangePassword: false,
    roles: ["FINANCE_ANALYST"],
    roleIds: ["role-fin"],
    permissions: new Set([
      "cost:view",
      "cost:edit",
      "cost:approve",
      "cost:export",
      "negotiation:edit",
    ]),
    ...overrides,
  };
}

describe("Phase 3 Cost Immutability, Negotiation History & Export Security", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.activityLog.create.mockResolvedValue({});
    mockPrisma.$transaction.mockImplementation(async (cb: (tx: typeof mockPrisma) => unknown) =>
      cb(mockPrisma)
    );
  });

  it("forbids modifying an APPROVED cost estimate version", async () => {
    const analyst = makeActor();
    mockPrisma.costEstimateVersion.findUnique.mockResolvedValue({
      id: "ver-approved",
      status: "APPROVED",
      estimate: {
        id: "est-1",
        deletedAt: null,
        confidentiality: "INTERNAL",
        createdById: analyst.userId,
        survey: {
          id: "srv-1",
          ownerId: analyst.userId,
          createdById: analyst.userId,
          confidentiality: "INTERNAL",
        },
      },
      lineItems: [],
    });

    await expect(
      upsertCostLineItem(
        analyst,
        {
          versionId: "ver-approved",
          categoryId: "cat-1",
          description: "Unauthorized edit",
          quantity: 1,
          unit: "ea",
          unitPrice: 100,
          costStatus: "ESTIMATED",
        },
        {}
      )
    ).rejects.toThrowError(DomainConflictError);
  });

  it("supersedes prior approved version when approving a new version", async () => {
    const analyst = makeActor();
    mockPrisma.costEstimateVersion.findUnique.mockResolvedValue({
      id: "ver-2",
      estimateId: "est-1",
      status: "SUBMITTED",
      contingencyPercent: new Prisma.Decimal(10),
      taxPercent: new Prisma.Decimal(0),
      additionalCharges: new Prisma.Decimal(0),
      estimate: {
        id: "est-1",
        deletedAt: null,
        confidentiality: "INTERNAL",
        createdById: analyst.userId,
        survey: {
          id: "srv-1",
          ownerId: analyst.userId,
          createdById: analyst.userId,
          confidentiality: "INTERNAL",
        },
      },
      lineItems: [
        {
          categoryId: "cat-1",
          quantity: new Prisma.Decimal(2),
          unitPrice: new Prisma.Decimal(500),
        },
      ],
    });

    await reviewCostVersion(analyst, "ver-2", "APPROVED", undefined, {});

    expect(mockPrisma.costEstimateVersion.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          estimateId: "est-1",
          status: "APPROVED",
        }),
        data: { status: "SUPERSEDED" },
      })
    );
    expect(mockPrisma.costEstimate.update).toHaveBeenCalledWith({
      where: { id: "est-1" },
      data: { activeVersionId: "ver-2" },
    });
  });

  it("preserves prior state in NegotiationEntryRevision when editing a negotiation entry", async () => {
    const analyst = makeActor();
    mockPrisma.negotiationEntry.findUnique.mockResolvedValue({
      id: "entry-1",
      threadId: "thread-1",
      subject: "Initial Lease Offer",
      description: "Proposed $5000/month",
      stage: "PROPOSAL_SUBMITTED",
      commercialDetails: "5-year term",
      proposedAmount: new Prisma.Decimal(5000),
      counterOfferAmount: null,
      nextAction: "Await response",
      followUpDate: null,
      confidentiality: "INTERNAL",
      createdById: analyst.userId,
      thread: { id: "thread-1", surveyId: "srv-1", deletedAt: null },
    });
    mockPrisma.negotiationEntryRevision.findFirst.mockResolvedValue(null);

    await editNegotiationEntry(
      analyst,
      {
        entryId: "entry-1",
        subject: "Updated Lease Offer",
        description: "Updated to $4800/month",
        stage: "UNDER_NEGOTIATION",
        proposedAmount: 4800,
        editReason: "Corrected monthly base figure",
      },
      {}
    );

    expect(mockPrisma.negotiationEntryRevision.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          entryId: "entry-1",
          revisionNumber: 1,
          editReason: "Corrected monthly base figure",
          snapshot: expect.objectContaining({
            subject: "Initial Lease Offer",
            proposedAmount: "5000",
          }),
        }),
      })
    );
  });

  it("denies exporting a CONFIDENTIAL cost version to unauthorized users", async () => {
    const viewer = makeActor({
      userId: "other-user",
      roles: ["MANAGEMENT_VIEWER"],
      permissions: new Set(["cost:export"]),
    });

    mockPrisma.costEstimateVersion.findUnique.mockResolvedValue({
      id: "ver-conf",
      estimate: {
        id: "est-conf",
        deletedAt: null,
        confidentiality: "CONFIDENTIAL",
        createdById: "owner-1",
        survey: {
          id: "srv-1",
          ownerId: "owner-1",
          createdById: "owner-1",
          confidentiality: "GENERAL",
        },
      },
      lineItems: [],
    });
    mockPrisma.confidentialAccessGrant.findFirst.mockResolvedValue(null);

    await expect(
      getAuthorizedCostVersion(viewer, "ver-conf", "export")
    ).rejects.toThrowError(AuthorizationError);
  });
});
