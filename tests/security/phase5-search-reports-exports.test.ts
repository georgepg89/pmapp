import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthorizationError } from "@/lib/authz/permissions";
import type { AuthenticatedActor } from "@/lib/auth/session";
import { resolveDashboardPersona } from "@/modules/dashboard/service";
import {
  renderWeeklyReportDocx,
  renderWeeklyReportPdf,
  renderWeeklyReportXlsx,
} from "@/lib/exports/weekly-report-exporter";
import type { WeeklyReportPayload } from "@/modules/reports/service";

const mockPrisma = vi.hoisted(() => ({
  survey: { findMany: vi.fn() },
  task: { findMany: vi.fn() },
  negotiationEntry: { findMany: vi.fn() },
  costEstimate: { findMany: vi.fn() },
  researchFinding: { findMany: vi.fn() },
  user: { findMany: vi.fn() },
  weeklyReport: { findUnique: vi.fn() },
  confidentialAccessGrant: {
    findFirst: vi.fn(),
    findMany: vi.fn(),
  },
}));

vi.mock("@/lib/db/prisma", () => ({
  prisma: mockPrisma,
  nextReferenceNumber: vi.fn().mockResolvedValue("RPT-2026-0001"),
}));

import { executeGlobalSearch } from "@/modules/search/service";
import { getAuthorizedWeeklyReportForExport } from "@/modules/reports/service";

function makeActor(overrides: Partial<AuthenticatedActor> = {}): AuthenticatedActor {
  return {
    sessionId: "sess-1",
    userId: "user-viewer",
    loginId: "MGT-01",
    email: "mgt@company.local",
    fullName: "Executive Viewer",
    jobTitle: "Director",
    department: "Management",
    mustChangePassword: false,
    roles: ["MANAGEMENT_VIEWER"],
    roleIds: ["role-mgt"],
    permissions: new Set([
      "survey:view",
      "task:view",
      "negotiation:view",
      "cost:view",
      "research:view",
      "users:view",
      "report:export",
    ]),
    ...overrides,
  };
}

const SAMPLE_REPORT: WeeklyReportPayload = {
  referenceNo: "RPT-2026-0001",
  title: "Weekly Management Report (2026-12-04 to 2026-12-11)",
  companyName: "SiteOps Enterprise Platform",
  periodStart: "2026-12-04",
  periodEnd: "2026-12-11",
  generatedAt: "2026-12-11T18:00:00.000Z",
  preparedBy: "Project Manager",
  maxConfidentiality: "INTERNAL",
  executiveSummary: {
    totalActiveSurveys: 4,
    newSurveysInPeriod: 1,
    completedSurveysInPeriod: 1,
    awaitingEvaluation: 2,
    overallProgressPercent: 68,
  },
  surveyEvaluations: [
    {
      referenceNo: "SRV-2026-0001",
      title: "North Logistics Hub",
      status: "UNDER_REVIEW",
      evaluation: "Strong transport connectivity",
      advantages: ["Highway adjacency"],
      disadvantages: ["Utility upgrade needed"],
      risks: ["Permit timeline"],
    },
  ],
  taskSummary: { totalTasks: 10, completedTasks: 7, pendingTasks: 3, overdueTasks: 1 },
  costSummary: {
    bySurvey: [
      {
        surveyRef: "SRV-2026-0001",
        estimateTitle: "Initial CapEx",
        currency: "USD",
        status: "APPROVED",
        grandTotal: "245000.00",
      },
    ],
    byCategory: [{ categoryName: "Infrastructure", totalAmount: "150000.00" }],
    approvedCount: 1,
    pendingApprovalCount: 0,
  },
  negotiationSummary: [
    {
      surveyRef: "SRV-2026-0001",
      threadTitle: "Land Lease Negotiation",
      stage: "COUNTEROFFER_RECEIVED",
      proposedAmount: "12000.00",
      counterOfferAmount: "13500.00",
      nextAction: "Review revised terms",
      followUpDate: "2026-12-15",
    },
  ],
  upcomingActivities: [
    {
      surveyRef: "SRV-2026-0001",
      title: "Final Electrical Inspection",
      dueDate: "2026-12-18",
      status: "IN_PROGRESS",
    },
  ],
  teamPerformance: [
    { memberName: "Jane Doe", assigned: 5, completed: 4, outstanding: 1 },
  ],
  managementAttention: ["[Risk] SRV-2026-0001: Permit timeline"],
};

describe("Phase 5 Global Search, Dashboards & Multi-Format Exports", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.confidentialAccessGrant.findMany.mockResolvedValue([]);
    mockPrisma.confidentialAccessGrant.findFirst.mockResolvedValue(null);
    mockPrisma.survey.findMany.mockResolvedValue([]);
    mockPrisma.task.findMany.mockResolvedValue([]);
    mockPrisma.researchFinding.findMany.mockResolvedValue([]);
    mockPrisma.user.findMany.mockResolvedValue([]);
  });

  it("excludes CONFIDENTIAL negotiation and cost items from Global Search when unauthorized", async () => {
    const viewer = makeActor();
    mockPrisma.negotiationEntry.findMany.mockResolvedValue([
      {
        id: "neg-secret",
        subject: "Secret Acquisition Bid",
        stage: "UNDER_NEGOTIATION",
        confidentiality: "HIGHLY_CONFIDENTIAL",
        createdById: "other-owner",
        thread: {
          id: "thread-1",
          title: "Secret Deal",
          createdById: "other-owner",
          confidentiality: "HIGHLY_CONFIDENTIAL",
        },
      },
    ]);
    mockPrisma.costEstimate.findMany.mockResolvedValue([
      {
        id: "cost-secret",
        title: "Secret M&A Costing",
        currency: "USD",
        confidentiality: "CONFIDENTIAL",
        createdById: "other-owner",
        survey: {
          id: "srv-1",
          referenceNo: "SRV-2026-0009",
          ownerId: "other-owner",
          createdById: "other-owner",
          confidentiality: "GENERAL",
        },
      },
    ]);

    const results = await executeGlobalSearch(viewer, { query: "Secret" });
    expect(results.negotiations).toHaveLength(0);
    expect(results.costs).toHaveLength(0);
  });

  it("denies exporting a CONFIDENTIAL weekly report to an unauthorized user", async () => {
    const viewer = makeActor();
    mockPrisma.weeklyReport.findUnique.mockResolvedValue({
      id: "rpt-conf",
      generatedById: "other-admin",
      maxConfidentiality: "CONFIDENTIAL",
      summaryPayload: SAMPLE_REPORT,
    });

    await expect(
      getAuthorizedWeeklyReportForExport(viewer, "rpt-conf", "PDF", {})
    ).rejects.toThrowError(AuthorizationError);
  });

  it("generates valid PDF, Excel (.xlsx), and Word (.docx) binary buffers", async () => {
    const [pdfBuf, xlsxBuf, docxBuf] = await Promise.all([
      renderWeeklyReportPdf(SAMPLE_REPORT),
      renderWeeklyReportXlsx(SAMPLE_REPORT),
      renderWeeklyReportDocx(SAMPLE_REPORT),
    ]);

    expect(pdfBuf.subarray(0, 5).toString("utf8")).toBe("%PDF-");
    // XLSX and DOCX are ZIP-based OpenXML containers starting with PK\x03\x04
    expect(xlsxBuf.subarray(0, 2).toString("utf8")).toBe("PK");
    expect(docxBuf.subarray(0, 2).toString("utf8")).toBe("PK");
  });

  it("maps roles accurately to dashboard personas", () => {
    expect(resolveDashboardPersona(makeActor({ roles: ["SUPER_ADMIN"] }))).toBe("ADMIN");
    expect(resolveDashboardPersona(makeActor({ roles: ["PROJECT_MANAGER"] }))).toBe("PROJECT_MANAGER");
    expect(resolveDashboardPersona(makeActor({ roles: ["MANAGEMENT_VIEWER"] }))).toBe("MANAGEMENT");
    expect(resolveDashboardPersona(makeActor({ roles: ["SURVEY_MEMBER"] }))).toBe("TEAM_MEMBER");
  });
});
