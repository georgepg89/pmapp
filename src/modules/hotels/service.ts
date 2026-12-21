import {
  ConfidentialityLevel,
  HotelCategory,
  HotelStatus,
  Prisma,
} from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { AuthenticatedActor } from "@/lib/auth/session";
import {
  assertPermission,
  AuthorizationError,
  canAccessConfidentialRecord,
  hasPermission,
  hasRole,
} from "@/lib/authz/permissions";
import { mergeChecklistResponses } from "@/lib/checklist-merge";
import { recordActivityLog } from "@/lib/audit/logger";
import type { RequestMetadata } from "@/modules/users/service";
import {
  computeHotelChecklistSummary,
  type HotelChecklistResponsesMap,
} from "@/modules/hotels/hotel-checklist-spec";

export const DEFAULT_EVENT_TARGET_ATTENDEES = 10000;
export const DEFAULT_STAY_TARGET_ATTENDEES = 1000;

export function calculateHotelStayCost(params: {
  blockedRooms: number;
  nights: number;
  ratePerNight: Prisma.Decimal | number | string;
  gstPercent: Prisma.Decimal | number | string;
}) {
  const rooms = new Prisma.Decimal(params.blockedRooms);
  const nights = new Prisma.Decimal(params.nights);
  const rate =
    params.ratePerNight instanceof Prisma.Decimal
      ? params.ratePerNight
      : new Prisma.Decimal(params.ratePerNight);
  const gst =
    params.gstPercent instanceof Prisma.Decimal
      ? params.gstPercent
      : new Prisma.Decimal(params.gstPercent);

  const baseCost = rooms.mul(nights).mul(rate).toDecimalPlaces(2);
  const gstAmount = baseCost.mul(gst).div(100).toDecimalPlaces(2);
  const totalWithGst = baseCost.plus(gstAmount).toDecimalPlaces(2);

  return { baseCost, gstAmount, totalWithGst };
}

export async function listAuthorizedHotels(actor: AuthenticatedActor) {
  assertPermission(actor, "survey:view");

  const [hotels, configs] = await Promise.all([
    prisma.hotel.findMany({
      where: { deletedAt: null },
      orderBy: [{ updatedAt: "desc" }, { name: "asc" }],
      include: {
        survey: { select: { id: true, referenceNo: true, title: true } },
        venueLinks: {
          include: {
            survey: { select: { id: true, referenceNo: true, title: true } },
          },
        },
        createdBy: { select: { fullName: true } },
        inspectedBy: { select: { fullName: true } },
      },
    }),
    prisma.systemConfig.findMany({
      where: { key: { in: ["event.targetAttendees", "event.stayTargetAttendees"] } },
    }),
  ]);

  const cfgMap = new Map(configs.map((c) => [c.key, c.value]));
  const totalEventAttendees =
    typeof cfgMap.get("event.targetAttendees") === "number" &&
    (cfgMap.get("event.targetAttendees") as number) > 0
      ? (cfgMap.get("event.targetAttendees") as number)
      : DEFAULT_EVENT_TARGET_ATTENDEES;

  const targetAttendees =
    typeof cfgMap.get("event.stayTargetAttendees") === "number" &&
    (cfgMap.get("event.stayTargetAttendees") as number) > 0
      ? (cfgMap.get("event.stayTargetAttendees") as number)
      : DEFAULT_STAY_TARGET_ATTENDEES;

  const visible = [];
  for (const h of hotels) {
    const ok = await canAccessConfidentialRecord({
      actor,
      entityType: "HOTEL",
      entityId: h.id,
      confidentiality: h.confidentiality,
      ownerOrCreatorIds: [h.createdById],
    });
    if (ok) visible.push(h);
  }

  let totalBlockedRooms = 0;
  let totalBlockedBeds = 0;
  let confirmedBeds = 0;
  let estimatedTotalCostInr = new Prisma.Decimal(0);

  const enriched = visible.map((h) => {
    const bedCapacity = h.blockedRooms * h.guestsPerRoom;
    const cost = calculateHotelStayCost({
      blockedRooms: h.blockedRooms,
      nights: h.nights,
      ratePerNight: h.ratePerNight,
      gstPercent: h.gstPercent,
    });

    if (h.status !== "REJECTED") {
      totalBlockedRooms += h.blockedRooms;
      totalBlockedBeds += bedCapacity;
      if (h.status === "CONFIRMED" || h.status === "BLOCKED") {
        confirmedBeds += bedCapacity;
      }
      if (h.currency === "INR") {
        estimatedTotalCostInr = estimatedTotalCostInr.plus(cost.totalWithGst);
      }
    }

    return {
      ...h,
      bedCapacity,
      baseCost: cost.baseCost,
      gstAmount: cost.gstAmount,
      totalWithGst: cost.totalWithGst,
    };
  });

  return {
    hotels: enriched,
    summary: {
      totalEventAttendees,
      targetAttendees,
      totalHotels: enriched.length,
      totalBlockedRooms,
      totalBlockedBeds,
      confirmedBeds,
      remainingAttendeesToPlace: Math.max(0, targetAttendees - totalBlockedBeds),
      coveragePercent: Math.min(
        100,
        Math.round((totalBlockedBeds / targetAttendees) * 100)
      ),
      estimatedTotalCostInr: estimatedTotalCostInr.toFixed(2),
    },
  };
}

export async function createHotel(
  actor: AuthenticatedActor,
  input: {
    surveyId?: string | null;
    surveyIds?: string[];
    name: string;
    category: HotelCategory;
    area: string;
    address: string;
    distanceToVenueKm?: number | null;
    totalRooms: number;
    blockedRooms: number;
    guestsPerRoom: number;
    nights: number;
    ratePerNight: number;
    gstPercent: number;
    currency: string;
    mealPlan: string;
    checkInDate?: Date | null;
    checkOutDate?: Date | null;
    contactPerson?: string;
    contactPhone?: string;
    contactEmail?: string;
    status: HotelStatus;
    notes?: string;
    confidentiality: ConfidentialityLevel;
  },
  meta: RequestMetadata
) {
  if (
    !hasPermission(actor, "survey:create") &&
    !hasPermission(actor, "checklist_response:edit") &&
    !hasPermission(actor, "survey:edit")
  ) {
    throw new AuthorizationError(
      "You do not have permission to add hotel inspections.",
      "FORBIDDEN"
    );
  }

  const effectiveSurveyIds = Array.from(
    new Set([
      ...(input.surveyIds ?? []),
      ...(input.surveyId ? [input.surveyId] : []),
    ])
  );
  const normalizedSurveyId = effectiveSurveyIds[0] ?? null;

  return prisma.$transaction(async (tx) => {
    const hotel = await tx.hotel.create({
      data: {
        surveyId: normalizedSurveyId,
        name: input.name,
        category: input.category,
        area: input.area || "Kochi",
        address: input.address,
        distanceToVenueKm:
          input.distanceToVenueKm != null
            ? new Prisma.Decimal(input.distanceToVenueKm)
            : null,
        totalRooms: input.totalRooms,
        blockedRooms: input.blockedRooms,
        guestsPerRoom: input.guestsPerRoom,
        nights: input.nights,
        ratePerNight: new Prisma.Decimal(input.ratePerNight),
        gstPercent: new Prisma.Decimal(input.gstPercent),
        currency: input.currency.toUpperCase(),
        mealPlan: input.mealPlan,
        checkInDate: input.checkInDate ?? null,
        checkOutDate: input.checkOutDate ?? null,
        contactPerson: input.contactPerson || null,
        contactPhone: input.contactPhone || null,
        contactEmail: input.contactEmail || null,
        status: input.status,
        notes: input.notes || null,
        inspectionResponses: {},
        inspectedById: actor.userId,
        inspectedAt: new Date(),
        confidentiality: input.confidentiality,
        createdById: actor.userId,
      },
    });

    if (effectiveSurveyIds.length > 0) {
      await tx.hotelVenueLink.createMany({
        data: effectiveSurveyIds.map((surveyId) => ({
          hotelId: hotel.id,
          surveyId,
        })),
        skipDuplicates: true,
      });
    }

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "HOTEL_CREATED",
        entityType: "Hotel",
        entityId: hotel.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        newValue: {
          name: hotel.name,
          surveyId: hotel.surveyId,
          area: hotel.area,
          status: hotel.status,
        },
      },
      tx
    );

    return hotel;
  });
}

export async function updateHotelBooking(
  actor: AuthenticatedActor,
  input: {
    hotelId: string;
    status: HotelStatus;
    blockedRooms?: number;
    ratePerNight?: number;
    gstPercent?: number;
    notes?: string;
  },
  meta: RequestMetadata
) {
  assertPermission(actor, "survey:edit");

  const existing = await prisma.hotel.findFirst({
    where: { id: input.hotelId, deletedAt: null },
  });
  if (!existing) {
    throw new AuthorizationError("Hotel record not found.", "NOT_FOUND");
  }

  const ok = await canAccessConfidentialRecord({
    actor,
    entityType: "HOTEL",
    entityId: existing.id,
    confidentiality: existing.confidentiality,
    ownerOrCreatorIds: [existing.createdById],
    requiredAction: "edit",
  });
  if (!ok) {
    throw new AuthorizationError("Hotel record not found.", "NOT_FOUND");
  }

  await prisma.$transaction(async (tx) => {
    await tx.hotel.update({
      where: { id: existing.id },
      data: {
        status: input.status,
        ...(input.blockedRooms !== undefined ? { blockedRooms: input.blockedRooms } : {}),
        ...(input.ratePerNight !== undefined
          ? { ratePerNight: new Prisma.Decimal(input.ratePerNight) }
          : {}),
        ...(input.gstPercent !== undefined
          ? { gstPercent: new Prisma.Decimal(input.gstPercent) }
          : {}),
        ...(input.notes !== undefined ? { notes: input.notes || null } : {}),
      },
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "HOTEL_UPDATED",
        entityType: "Hotel",
        entityId: existing.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        previousValue: { status: existing.status, blockedRooms: existing.blockedRooms },
        newValue: {
          status: input.status,
          blockedRooms: input.blockedRooms ?? existing.blockedRooms,
        },
      },
      tx
    );
  });
}

export function canActorDeleteHotel(
  actor: AuthenticatedActor,
  hotel: { createdById: string }
): boolean {
  if (
    hasPermission(actor, "survey:delete") ||
    hasRole(actor, "SUPER_ADMIN") ||
    hasRole(actor, "ADMIN") ||
    hasRole(actor, "ICC") ||
    hasRole(actor, "ICCA")
  ) {
    return true;
  }
  return (
    hotel.createdById === actor.userId &&
    (hasPermission(actor, "survey:edit") || hasPermission(actor, "checklist_response:edit"))
  );
}

export async function saveHotelInspection(
  actor: AuthenticatedActor,
  input: {
    hotelId: string;
    surveyId?: string | null;
    surveyIds?: string[];
    name: string;
    category: HotelCategory;
    area?: string;
    address: string;
    status: HotelStatus;
    inspectionResponses: HotelChecklistResponsesMap;
    changedKeys?: string[];
  },
  meta: RequestMetadata
) {
  if (
    !hasPermission(actor, "checklist_response:edit") &&
    !hasPermission(actor, "survey:edit")
  ) {
    throw new AuthorizationError(
      "You do not have permission to edit hotel inspection checklists.",
      "FORBIDDEN"
    );
  }

  const existing = await prisma.hotel.findFirst({
    where: { id: input.hotelId, deletedAt: null },
  });
  if (!existing) {
    throw new AuthorizationError("Hotel record not found.", "NOT_FOUND");
  }

  const ok = await canAccessConfidentialRecord({
    actor,
    entityType: "HOTEL",
    entityId: existing.id,
    confidentiality: existing.confidentiality,
    ownerOrCreatorIds: [existing.createdById],
    requiredAction: "edit",
  });
  if (!ok) {
    throw new AuthorizationError("Hotel record not found.", "NOT_FOUND");
  }

  const effectiveSurveyIds =
    input.surveyIds !== undefined
      ? Array.from(new Set(input.surveyIds))
      : input.surveyId
        ? [input.surveyId]
        : [];
  const normalizedSurveyId = effectiveSurveyIds[0] ?? null;

  const summary = await prisma.$transaction(async (tx) => {
    // Sync multi-venue links
    await tx.hotelVenueLink.deleteMany({ where: { hotelId: existing.id } });
    if (effectiveSurveyIds.length > 0) {
      await tx.hotelVenueLink.createMany({
        data: effectiveSurveyIds.map((surveyId) => ({
          hotelId: existing.id,
          surveyId,
        })),
        skipDuplicates: true,
      });
    }

    // Read latest hotel responses inside the transaction and merge field-by-field so concurrent edits
    // by different team members on different sections never overwrite each other.
    const latest = await tx.hotel.findUnique({
      where: { id: existing.id },
      select: { inspectionResponses: true },
    });
    const mergedResponses = mergeChecklistResponses(
      latest?.inspectionResponses ?? existing.inspectionResponses,
      input.inspectionResponses,
      input.changedKeys
    );
    const mergedSummary = computeHotelChecklistSummary(mergedResponses);
    const effectiveRate =
      mergedSummary.doubleOfferedInr > 0
        ? mergedSummary.doubleOfferedInr
        : mergedSummary.familyOfferedInr > 0
          ? mergedSummary.familyOfferedInr
          : mergedSummary.suiteOfferedInr;

    await tx.hotel.update({
      where: { id: existing.id },
      data: {
        surveyId: normalizedSurveyId,
        name: input.name,
        category: input.category,
        area: input.area?.trim() || existing.area || "Kochi",
        address: input.address,
        status: input.status,
        distanceToVenueKm:
          mergedSummary.distanceKm != null ? new Prisma.Decimal(mergedSummary.distanceKm) : null,
        travelTimeMinutes: mergedSummary.travelTimeMinutes,
        totalRooms:
          mergedSummary.totalRoomsAvailable > 0
            ? mergedSummary.totalRoomsAvailable
            : existing.totalRooms,
        blockedRooms:
          mergedSummary.totalBlockableRooms > 0
            ? mergedSummary.totalBlockableRooms
            : existing.blockedRooms,
        ratePerNight:
          effectiveRate > 0 ? new Prisma.Decimal(effectiveRate) : existing.ratePerNight,
        contactPerson: mergedSummary.contactPersonName || existing.contactPerson,
        mealPlan: mergedSummary.breakfastIncluded || existing.mealPlan,
        inspectionResponses: mergedResponses as Prisma.InputJsonValue,
        inspectedById: actor.userId,
        inspectedAt: new Date(),
      },
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "HOTEL_INSPECTION_SAVED",
        entityType: "Hotel",
        entityId: existing.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: {
          hotelName: input.name,
          surveyId: normalizedSurveyId,
          totalBlockableRooms: mergedSummary.totalBlockableRooms,
          answeredCount: mergedSummary.answeredCount,
        },
      },
      tx
    );

    return mergedSummary;
  });

  return {
    id: existing.id,
    totalBlockableRooms: summary.totalBlockableRooms,
    answeredCount: summary.answeredCount,
  };
}

export async function deleteHotel(
  actor: AuthenticatedActor,
  hotelId: string,
  meta: RequestMetadata
) {
  const existing = await prisma.hotel.findFirst({
    where: { id: hotelId, deletedAt: null },
  });
  if (!existing) {
    throw new AuthorizationError("Hotel record not found.", "NOT_FOUND");
  }

  if (!canActorDeleteHotel(actor, existing)) {
    throw new AuthorizationError(
      "You do not have permission to delete this hotel record.",
      "FORBIDDEN"
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.hotel.update({
      where: { id: existing.id },
      data: { deletedAt: new Date() },
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "HOTEL_DELETED",
        entityType: "Hotel",
        entityId: existing.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: { hotelName: existing.name, surveyId: existing.surveyId },
      },
      tx
    );
  });
}
