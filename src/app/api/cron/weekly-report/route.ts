import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import type { AuthenticatedActor } from "@/lib/auth/session";
import { generateWeeklyReport } from "@/modules/reports/service";

function isAuthorizedCron(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret === "CHANGE_ME_CRON_BEARER_SECRET") {
    return false;
  }
  return req.headers.get("authorization") === `Bearer ${secret}`;
}

export async function POST(req: NextRequest) {
  if (!isAuthorizedCron(req)) {
    return NextResponse.json(
      { ok: false, error: { code: "UNAUTHORIZED", message: "Invalid cron secret." } },
      { status: 401 }
    );
  }

  try {
    // Locate an active Super Admin or Admin account to attribute scheduled report generation
    const systemOwner = await prisma.user.findFirst({
      where: {
        isActive: true,
        rolesAssigned: { some: { role: { code: { in: ["SUPER_ADMIN", "ADMIN"] } } } },
      },
      select: { id: true, loginId: true, email: true, fullName: true },
    });

    if (!systemOwner) {
      return NextResponse.json(
        { ok: false, error: { code: "NOT_FOUND", message: "No active admin account found." } },
        { status: 404 }
      );
    }

    const periodEnd = new Date();
    const periodStart = new Date(periodEnd.getTime() - 7 * 24 * 60 * 60 * 1000);

    // Scheduled unattended reports strictly cap confidentiality at INTERNAL so confidential
    // data is never exposed outside interactive authorized sessions.
    const syntheticActor: AuthenticatedActor = {
      sessionId: "cron",
      userId: systemOwner.id,
      loginId: systemOwner.loginId,
      email: systemOwner.email,
      fullName: `${systemOwner.fullName} (Scheduled)`,
      jobTitle: "Automated Scheduler",
      department: "System",
      mustChangePassword: false,
      roles: ["ADMIN"],
      roleIds: [],
      permissions: new Set(["report:generate", "report:view", "survey:view", "task:view"]),
    };

    const report = await generateWeeklyReport(
      syntheticActor,
      {
        periodStart,
        periodEnd,
        isScheduled: true,
        confidentialityCeiling: "INTERNAL",
      },
      { ipAddress: "cron", userAgent: "vercel-cron" }
    );

    return NextResponse.json({
      ok: true,
      data: { id: report.id, referenceNo: report.referenceNo },
    });
  } catch (err) {
    console.error("Scheduled weekly report error:", err);
    return NextResponse.json(
      { ok: false, error: { code: "INTERNAL_ERROR", message: "Weekly report job failed." } },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  return POST(req);
}
