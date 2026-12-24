import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/authz/permissions";
import { prisma } from "@/lib/db/prisma";
import { signVenueQuestionnaireToken } from "@/lib/surveys/venue-questionnaire-token";
import { canActorDeleteSurvey, listSurveys } from "@/modules/surveys/service";
import { formatInr } from "@/modules/surveys/sub-venue-spec";
import { SurveysListClient } from "./surveys-list-client";

export default async function SurveysPage() {
  const actor = await requireSession();
  if (!hasPermission(actor, "survey:view")) {
    redirect("/");
  }

  const [surveys, teamMembers] = await Promise.all([
    listSurveys(actor),
    prisma.user.findMany({
      where: { isActive: true },
      orderBy: { fullName: "asc" },
      select: { id: true, fullName: true, loginId: true },
    }),
  ]);

  return (
    <SurveysListClient
      canCreate={hasPermission(actor, "survey:create")}
      teamMembers={teamMembers}
      surveys={surveys.map((s) => {
        const est = s.costEstimates[0];
        const ver = est?.versions[0];
        const selectedSubs = s.subVenues.filter((sv) => sv.isSelectedForEvent);
        const activePool = selectedSubs.length > 0 ? selectedSubs : s.subVenues;
        const combinedSubCostInr = activePool.reduce(
          (sum, sv) => sum + Number(sv.totalEstimatedCostInr ?? 0),
          0
        );
        const subVenueCostLabel =
          combinedSubCostInr > 0 ? formatInr(combinedSubCostInr) : null;

        // Pick the most recent updater across the venue itself and its sub-venue checklists
        let lastUpdatedByName = s.updatedBy?.fullName ?? null;
        let lastUpdatedAt = s.updatedAt;
        for (const sv of s.subVenues) {
          if (sv.inspectedBy?.fullName && sv.updatedAt >= lastUpdatedAt) {
            lastUpdatedByName = sv.inspectedBy.fullName;
            lastUpdatedAt = sv.updatedAt;
          }
        }
        return {
          id: s.id,
          referenceNo: s.referenceNo,
          title: s.title,
          locationName: s.locationName,
          city: s.city,
          country: s.country,
          venueType: s.venueType,
          seatingCapacity: s.seatingCapacity,
          parkingCapacity: s.parkingCapacity,
          distanceFromAirportKm: s.distanceFromAirportKm
            ? s.distanceFromAirportKm.toString()
            : null,
          surveyDate: s.surveyDate.toISOString(),
          status: s.status,
          priority: s.priority,
          confidentiality: s.confidentiality,
          ownerName: s.owner.fullName,
          createdByName: s.createdBy.fullName,
          lastUpdatedByName,
          lastUpdatedAt: lastUpdatedAt.toISOString(),
          latestCostLabel:
            subVenueCostLabel ??
            (ver ? `${est.currency} ${ver.grandTotalAmount.toFixed(0)}` : null),
          subVenueCount: s.subVenues.length,
          selectedSubVenueCount: selectedSubs.length,
          negotiationStage: s.negotiationThreads[0]?.currentStage ?? null,
          checklistCount: s._count.checklistResponses,
          taskCount: s._count.tasks,
          canDelete: canActorDeleteSurvey(actor, { ownerId: s.owner.id }),
          shareSig: signVenueQuestionnaireToken(s.id),
        };
      })}
    />
  );
}
