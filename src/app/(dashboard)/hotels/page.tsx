import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/authz/permissions";
import { canActorDeleteHotel, listAuthorizedHotels } from "@/modules/hotels/service";
import type { HotelChecklistResponsesMap } from "@/modules/hotels/hotel-checklist-spec";
import { listSurveys } from "@/modules/surveys/service";
import { HotelsWorkspaceClient } from "./hotels-client";

export default async function HotelsPage({
  searchParams,
}: {
  searchParams: Promise<{ venueId?: string }>;
}) {
  const actor = await requireSession();
  if (!hasPermission(actor, "survey:view")) {
    redirect("/");
  }

  const sp = await searchParams;

  const [{ hotels }, venues] = await Promise.all([
    listAuthorizedHotels(actor),
    listSurveys(actor),
  ]);

  const canInspect =
    hasPermission(actor, "checklist_response:edit") ||
    hasPermission(actor, "survey:edit") ||
    hasPermission(actor, "survey:create");

  return (
    <HotelsWorkspaceClient
      initialVenueId={sp.venueId ?? "ALL"}
      canCreate={canInspect}
      canEdit={canInspect}
      venues={venues.map((v) => ({
        id: v.id,
        referenceNo: v.referenceNo,
        title: v.title,
        locationName: v.locationName,
      }))}
      hotels={hotels.map((h) => {
        const linkedVenuesMap = new Map<string, string>();
        for (const link of h.venueLinks) {
          linkedVenuesMap.set(
            link.survey.id,
            `${link.survey.referenceNo} — ${link.survey.title}`
          );
        }
        if (h.survey && !linkedVenuesMap.has(h.survey.id)) {
          linkedVenuesMap.set(
            h.survey.id,
            `${h.survey.referenceNo} — ${h.survey.title}`
          );
        }
        const surveyIds = Array.from(linkedVenuesMap.keys());
        const venueLabel =
          linkedVenuesMap.size > 0
            ? Array.from(linkedVenuesMap.values()).join(" • ")
            : null;

        return {
          id: h.id,
          surveyId: h.surveyId,
          surveyIds,
          venueLabel,
          name: h.name,
          category: h.category,
          area: h.area,
          address: h.address,
          distanceToVenueKm: h.distanceToVenueKm ? h.distanceToVenueKm.toString() : null,
          travelTimeMinutes: h.travelTimeMinutes,
          totalRooms: h.totalRooms,
          blockedRooms: h.blockedRooms,
          ratePerNight: h.ratePerNight.toFixed(2),
          status: h.status,
          inspectionResponses:
            (h.inspectionResponses as HotelChecklistResponsesMap | null) ?? {},
          createdByName: h.createdBy.fullName,
          inspectedByName: h.inspectedBy?.fullName ?? null,
          inspectedAt: h.inspectedAt ? h.inspectedAt.toISOString() : null,
          canDelete: canActorDeleteHotel(actor, { createdById: h.createdById }),
        };
      })}
    />
  );
}
