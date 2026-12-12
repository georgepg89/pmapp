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
} from "@/lib/authz/permissions";
import { recordActivityLog } from "@/lib/audit/logger";
import type { RequestMetadata } from "@/modules/users/service";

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
      orderBy: [{ status: "asc" }, { blockedRooms: "desc" }, { name: "asc" }],
      include: {
        createdBy: { select: { fullName: true } },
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
  assertPermission(actor, "survey:create");

  return prisma.$transaction(async (tx) => {
    const hotel = await tx.hotel.create({
      data: {
        name: input.name,
        category: input.category,
        area: input.area,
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
        confidentiality: input.confidentiality,
        createdById: actor.userId,
      },
    });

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
          area: hotel.area,
          blockedRooms: hotel.blockedRooms,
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
