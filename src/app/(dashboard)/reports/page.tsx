import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/authz/permissions";
import { prisma } from "@/lib/db/prisma";
import { listAuthorizedWeeklyReports } from "@/modules/reports/service";
import { listSurveys } from "@/modules/surveys/service";
import { ReportsWorkspaceClient } from "./reports-client";

export default async function ReportsPage() {
  const actor = await requireSession();
  if (!hasPermission(actor, "report:view")) {
    redirect("/");
  }

  const [reports, venues, hotelCounts] = await Promise.all([
    listAuthorizedWeeklyReports(actor),
    hasPermission(actor, "survey:view") ? listSurveys(actor) : Promise.resolve([]),
    prisma.hotel.groupBy({
      by: ["surveyId"],
      where: { deletedAt: null, surveyId: { not: null } },
      _count: { _all: true },
    }),
  ]);

  const hotelCountMap = new Map(
    hotelCounts.map((row) => [row.surveyId ?? "", row._count._all])
  );

  return (
    <ReportsWorkspaceClient
      canGenerate={hasPermission(actor, "report:generate")}
      canExport={hasPermission(actor, "report:export")}
      venues={venues.map((v) => ({
        id: v.id,
        referenceNo: v.referenceNo,
        title: v.title,
        locationName: v.locationName,
        subVenueCount: v.subVenues.length,
        hotelCount: hotelCountMap.get(v.id) ?? 0,
      }))}
      reports={reports.map((r) => ({
        id: r.id,
        referenceNo: r.referenceNo,
        title: r.title,
        periodStart: r.periodStart.toISOString(),
        periodEnd: r.periodEnd.toISOString(),
        generatedByName: r.generatedBy.fullName,
        isScheduled: r.isScheduled,
        maxConfidentiality: r.maxConfidentiality,
        createdAt: r.createdAt.toISOString(),
        exportCount: r.exports.length,
      }))}
    />
  );
}
