import { notFound } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { listChecklistTemplates } from "@/modules/checklists/service";
import { canActorDeleteSurvey, getSurveyProfile } from "@/modules/surveys/service";
import type {
  SubVenueResponsesMap,
  VenueGeneralDetails,
} from "@/modules/surveys/sub-venue-spec";
import { SurveyProfileTabs } from "./survey-profile-tabs";

export default async function SurveyProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const actor = await requireSession();
  const [{ id }, sp] = await Promise.all([params, searchParams]);

  try {
    const [profile, templates, teamMembers, roles, costCategories, linkedHotelCount] = await Promise.all([
      getSurveyProfile(actor, id),
      listChecklistTemplates(actor),
      prisma.user.findMany({
        where: { isActive: true },
        orderBy: { fullName: "asc" },
        select: { id: true, fullName: true, loginId: true },
      }),
      prisma.role.findMany({
        where: { isActive: true },
        orderBy: { name: "asc" },
        select: { id: true, code: true, name: true },
      }),
      prisma.costCategory.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        select: { id: true, code: true, name: true },
      }),
      prisma.hotel.count({
        where: {
          deletedAt: null,
          OR: [
            { surveyId: id },
            { venueLinks: { some: { surveyId: id } } },
          ],
        },
      }),
    ]);

    return (
      <SurveyProfileTabs
        initialTab={sp.tab}
        linkedHotelCount={linkedHotelCount}
        canDelete={canActorDeleteSurvey(actor, {
          ownerId: profile.ownerId,
          createdById: profile.createdById,
        })}
        permissions={Array.from(actor.permissions)}
        teamMembers={teamMembers}
        roles={roles}
        costCategories={costCategories}
        templates={templates.map((t) => ({
          id: t.id,
          name: t.name,
          category: t.category,
        }))}
        inspectionDetails={
          (profile.inspectionDetails as VenueGeneralDetails | null) ?? {}
        }
        subVenues={profile.subVenues.map((sv) => ({
          id: sv.id,
          name: sv.name,
          subVenueType: sv.subVenueType,
          isSelectedForEvent: sv.isSelectedForEvent,
          usableAreaSqFt: sv.usableAreaSqFt ? sv.usableAreaSqFt.toString() : null,
          seatingCapacity: sv.seatingCapacity,
          parkingCapacity: sv.parkingCapacity,
          quotedRentalInr: sv.quotedRentalInr.toFixed(2),
          additionalCostInr: sv.additionalCostInr.toFixed(2),
          totalEstimatedCostInr: sv.totalEstimatedCostInr.toFixed(2),
          responses: (sv.responses as SubVenueResponsesMap | null) ?? {},
          inspectedByName: sv.inspectedBy?.fullName ?? null,
          updatedAt: sv.updatedAt.toISOString(),
        }))}
        survey={{
          id: profile.id,
          referenceNo: profile.referenceNo,
          title: profile.title,
          locationName: profile.locationName,
          address: profile.address,
          city: profile.city,
          state: profile.state,
          country: profile.country,
          latitude: profile.latitude ? profile.latitude.toString() : null,
          longitude: profile.longitude ? profile.longitude.toString() : null,
          venueType: profile.venueType,
          seatingCapacity: profile.seatingCapacity,
          parkingCapacity: profile.parkingCapacity,
          distanceFromAirportKm: profile.distanceFromAirportKm
            ? profile.distanceFromAirportKm.toString()
            : null,
          surveyDate: profile.surveyDate.toISOString(),
          ownerId: profile.ownerId,
          ownerName: profile.owner.fullName,
          status: profile.status,
          priority: profile.priority,
          confidentiality: profile.confidentiality,
          description: profile.description,
          overallEvaluation: profile.overallEvaluation,
          createdByName: profile.createdBy.fullName,
          createdAt: profile.createdAt.toISOString(),
          updatedByName: profile.updatedBy?.fullName ?? null,
          updatedAt: profile.updatedAt.toISOString(),
          assignedMembers: profile.assignments.map((a) => ({
            id: a.user.id,
            fullName: a.user.fullName,
            loginId: a.user.loginId,
          })),
          confidentialGrants: profile.confidentialGrants.map((g) => ({
            id: g.id,
            granteeLabel: g.granteeUser
              ? `User: ${g.granteeUser.fullName} (${g.granteeUser.loginId})`
              : `Role: ${g.granteeRole?.name ?? "Unknown"}`,
            canView: g.canView,
            canEdit: g.canEdit,
            canExport: g.canExport,
          })),
        }}
        checklistResponses={profile.checklistResponses.map((r) => ({
          id: r.id,
          itemNameSnapshot: r.itemNameSnapshot,
          categorySnapshot: r.categorySnapshot,
          responseTypeSnapshot: r.responseTypeSnapshot,
          optionsSnapshot: Array.isArray(r.optionsSnapshot)
            ? (r.optionsSnapshot as string[])
            : null,
          isMandatorySnapshot: r.isMandatorySnapshot,
          status: r.status,
          responseValue: r.responseValue,
          numericValue: r.numericValue ? r.numericValue.toString() : null,
          dateValue: r.dateValue ? r.dateValue.toISOString() : null,
          comments: r.comments,
          completedByName: r.completedBy?.fullName ?? null,
        }))}
        observations={profile.observations.map((o) => ({
          id: o.id,
          type: o.type,
          title: o.title,
          content: o.content,
          confidentiality: o.confidentiality,
          authorName: o.author.fullName,
          createdAt: o.createdAt.toISOString(),
        }))}
        findings={profile.researchFindings.map((f) => ({
          id: f.id,
          title: f.title,
          description: f.description,
          source: f.source,
          referenceUrl: f.referenceUrl,
          category: f.category,
          confidentiality: f.confidentiality,
          authorName: f.author.fullName,
          createdAt: f.createdAt.toISOString(),
        }))}
        attachments={profile.attachments.map((a) => ({
          id: a.id,
          fileName: a.fileName,
          mimeType: a.mimeType,
          sizeBytes: a.sizeBytes,
          versionNumber: a.versionNumber,
          confidentiality: a.confidentiality,
          uploadedByName: a.uploadedBy.fullName,
          createdAt: a.createdAt.toISOString(),
        }))}
        costEstimates={profile.costEstimates.map((c) => ({
          id: c.id,
          title: c.title,
          currency: c.currency,
          confidentiality: c.confidentiality,
          versions: c.versions.map((v) => ({
            id: v.id,
            versionNumber: v.versionNumber,
            status: v.status,
            contingencyPercent: v.contingencyPercent.toFixed(2),
            taxPercent: v.taxPercent.toFixed(2),
            additionalCharges: v.additionalCharges.toFixed(2),
            subtotalAmount: v.subtotalAmount.toFixed(2),
            contingencyAmount: v.contingencyAmount.toFixed(2),
            taxAmount: v.taxAmount.toFixed(2),
            grandTotalAmount: v.grandTotalAmount.toFixed(2),
            notes: v.notes,
            lineItems: v.lineItems.map((li) => ({
              id: li.id,
              categoryId: li.categoryId,
              categoryName: li.category.name,
              description: li.description,
              quantity: li.quantity.toFixed(2),
              unit: li.unit,
              unitPrice: li.unitPrice.toFixed(2),
              lineTotal: li.lineTotal.toFixed(2),
              vendorName: li.vendorName,
              costStatus: li.costStatus,
            })),
          })),
        }))}
        negotiationThreads={profile.negotiationThreads.map((n) => ({
          id: n.id,
          title: n.title,
          currentStage: n.currentStage,
        }))}
        tasks={profile.tasks.map((t) => ({
          id: t.id,
          referenceNo: t.referenceNo,
          title: t.title,
          status: t.status,
        }))}
        milestones={profile.milestones.map((m) => ({
          id: m.id,
          title: m.title,
          status: m.status,
          dueDate: m.dueDate.toISOString(),
        }))}
        activityHistory={profile.activityHistory.map((ev) => ({
          id: ev.id,
          action: ev.action,
          actorName: ev.user ? `${ev.user.fullName} (${ev.user.loginId})` : "System",
          createdAt: ev.createdAt.toISOString(),
        }))}
      />
    );
  } catch {
    notFound();
  }
}
