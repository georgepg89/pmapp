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

  const [reports, venues, activeHotels] = await Promise.all([
    listAuthorizedWeeklyReports(actor),
    hasPermission(actor, "survey:view") ? listSurveys(actor) : Promise.resolve([]),
    prisma.hotel.findMany({
      where: { deletedAt: null },
      select: {
        id: true,
        surveyId: true,
        venueLinks: { select: { surveyId: true } },
      },
    }),
  ]);

  // Count distinct hotels linked to each venue via primary surveyId OR multi-venue HotelVenueLink
  const venueHotelSets = new Map<string, Set<string>>();
  for (const h of activeHotels) {
    if (h.surveyId) {
      const set = venueHotelSets.get(h.surveyId) ?? new Set<string>();
      set.add(h.id);
      venueHotelSets.set(h.surveyId, set);
    }
    for (const link of h.venueLinks) {
      const set = venueHotelSets.get(link.surveyId) ?? new Set<string>();
      set.add(h.id);
      venueHotelSets.set(link.surveyId, set);
    }
  }

  return (
    <ReportsWorkspaceClient
      canGenerate={hasPermission(actor, "report:generate")}
      canExport={hasPermission(actor, "report:export")}
      venues={venues.map((v) => {
        const selectedSubs = v.subVenues.filter((sv) => sv.isSelectedForEvent);
        const totalSeating = selectedSubs.reduce((sum, sv) => sum + (sv.seatingCapacity ?? 0), 0);
        const grandTotalInr = Math.round(
          selectedSubs.reduce((sum, sv) => sum + Number(sv.totalEstimatedCostInr ?? 0), 0)
        );
        return {
          id: v.id,
          referenceNo: v.referenceNo,
          title: v.title,
          locationName: v.locationName,
          subVenueCount: v.subVenues.length,
          selectedSubVenueCount: selectedSubs.length,
          totalSeating,
          grandTotalInr,
          hotelCount: venueHotelSets.get(v.id)?.size ?? 0,
        };
      })}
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
