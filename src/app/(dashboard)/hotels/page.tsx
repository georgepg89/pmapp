import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/authz/permissions";
import { prisma } from "@/lib/db/prisma";
import { signHotelQuestionnaireToken } from "@/lib/hotels/questionnaire-token";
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

  const hotelIds = hotels.map((h) => h.id);
  const hotelAttachments =
    hotelIds.length > 0
      ? await prisma.attachment.findMany({
          where: {
            entityType: "HOTEL",
            entityId: { in: hotelIds },
            deletedAt: null,
          },
          orderBy: { createdAt: "desc" },
          include: {
            uploadedBy: { select: { fullName: true } },
          },
        })
      : [];

  const attachmentsByHotel = new Map<
    string,
    Array<{
      id: string;
      fileName: string;
      mimeType: string;
      sizeBytes: number;
      uploadedByName: string;
      createdAt: string;
    }>
  >();
  for (const att of hotelAttachments) {
    const list = attachmentsByHotel.get(att.entityId) ?? [];
    list.push({
      id: att.id,
      fileName: att.fileName,
      mimeType: att.mimeType,
      sizeBytes: att.sizeBytes,
      uploadedByName: att.uploadedBy.fullName,
      createdAt: att.createdAt.toISOString(),
    });
    attachmentsByHotel.set(att.entityId, list);
  }

  const canInspect =
    hasPermission(actor, "checklist_response:edit") ||
    hasPermission(actor, "survey:edit") ||
    hasPermission(actor, "survey:create");

  return (
    <HotelsWorkspaceClient
      initialVenueId={sp.venueId ?? "ALL"}
      canCreate={canInspect}
      canEdit={canInspect}
      canUpload={hasPermission(actor, "attachment:upload")}
      canDownload={hasPermission(actor, "attachment:download")}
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
          shareSig: signHotelQuestionnaireToken(h.id),
          attachments: attachmentsByHotel.get(h.id) ?? [],
        };
      })}
    />
  );
}
