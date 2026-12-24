import { HotelCategory, Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { recordActivityLog } from "@/lib/audit/logger";
import { verifyHotelQuestionnaireToken } from "@/lib/hotels/questionnaire-token";
import { sendPushToUsers } from "@/lib/push/web-push";
import {
  computeHotelChecklistSummary,
  type HotelAnswerEntry,
  type HotelChecklistResponsesMap,
} from "@/modules/hotels/hotel-checklist-spec";

const yesNoFieldSchema = z.object({
  choice: z.enum(["", "Yes", "No"]).default(""),
  details: z.string().trim().max(1000).default(""),
});

const hotelQuestionnaireSchema = z.object({
  hotelId: z.string().uuid().optional().nullable().or(z.literal("")),
  sig: z.string().max(64).optional().nullable().or(z.literal("")),
  // Honeypot anti-spam field — must remain empty
  website: z.string().max(200).optional().default(""),

  // 1. Hotel Details
  hotelName: z.string().trim().min(2, "Please enter the name of the hotel").max(200),
  address: z.string().trim().min(3, "Please enter the hotel address / location").max(300),
  hotelType: z.enum(["BUDGET", "THREE_STAR", "FOUR_STAR", "FIVE_STAR"]).default("FOUR_STAR"),
  hotelTypeNotes: z.string().trim().max(300).default(""),
  contactPerson: z.string().trim().max(150).default(""),
  contactPhone: z.string().trim().max(64).default(""),
  contactEmail: z.string().trim().max(200).default(""),

  // 2. Check-In, Check-Out and Room Inventory
  checkInTime: z.string().trim().max(300).default(""),
  checkOutTime: z.string().trim().max(300).default(""),
  totalRoomsAvailable: z.string().trim().max(100).default(""),
  totalRoomsNotes: z.string().trim().max(300).default(""),
  doubleRoomsAvailable: z.string().trim().max(100).default(""),
  doubleRoomSize: z.string().trim().max(300).default(""),
  doubleRoomsBlockable: z.string().trim().max(100).default(""),
  doubleRoomsBlockableNotes: z.string().trim().max(300).default(""),
  familyRoomsAvailable: z.string().trim().max(100).default(""),
  familyRoomSize: z.string().trim().max(300).default(""),
  familyRoomsBlockable: z.string().trim().max(100).default(""),
  familyRoomsBlockableNotes: z.string().trim().max(300).default(""),
  suitesAvailable: z.string().trim().max(100).default(""),
  suiteSize: z.string().trim().max(300).default(""),
  suitesBlockable: z.string().trim().max(100).default(""),
  suitesBlockableNotes: z.string().trim().max(300).default(""),

  // 3. Dining and Hotel Facilities
  restaurantAvailable: yesNoFieldSchema,
  breakfastIncluded: yesNoFieldSchema,
  busParkingAvailable: yesNoFieldSchema,
  meetingRoomsLobby: yesNoFieldSchema,
  welcomeDeskLobby: yesNoFieldSchema,
  swimmingPoolAvailable: yesNoFieldSchema,

  additionalComments: z.string().trim().max(3000).default(""),
});

function mergeAnswer(
  existing: HotelChecklistResponsesMap,
  key: string,
  value: string,
  comment?: string
) {
  const cleanVal = value.trim();
  const cleanComment = (comment ?? "").trim();
  if (!cleanVal && !cleanComment) return;
  const prev = existing[key];
  existing[key] = {
    ...(prev ?? {}),
    ...(cleanVal ? { value: cleanVal } : {}),
    ...(cleanComment ? { comment: cleanComment } : {}),
  } satisfies HotelAnswerEntry;
}

export async function POST(req: NextRequest) {
  try {
    const raw = await req.json();
    const parsed = hotelQuestionnaireSchema.safeParse(raw);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "VALIDATION_ERROR",
            message: firstIssue?.message ?? "Please check the required fields and try again.",
          },
        },
        { status: 400 }
      );
    }

    const input = parsed.data;

    // Silent accept for honeypot spam bots
    if (input.website.trim() !== "") {
      return NextResponse.json({ ok: true, data: { submitted: true } });
    }

    const targetHotelId = input.hotelId?.trim() || "";
    const targetSig = input.sig?.trim() || "";
    let existingHotel: {
      id: string;
      name: string;
      status: string;
      notes: string | null;
      inspectionResponses: Prisma.JsonValue;
      createdById: string;
    } | null = null;

    if (targetHotelId) {
      if (!verifyHotelQuestionnaireToken(targetHotelId, targetSig)) {
        return NextResponse.json(
          {
            ok: false,
            error: {
              code: "FORBIDDEN",
              message: "Invalid or expired hotel questionnaire link. Please request a fresh link.",
            },
          },
          { status: 403 }
        );
      }
      existingHotel = await prisma.hotel.findFirst({
        where: { id: targetHotelId, deletedAt: null },
        select: {
          id: true,
          name: true,
          status: true,
          notes: true,
          inspectionResponses: true,
          createdById: true,
        },
      });
      if (!existingHotel) {
        return NextResponse.json(
          {
            ok: false,
            error: {
              code: "NOT_FOUND",
              message: "This hotel record was not found.",
            },
          },
          { status: 404 }
        );
      }
    }

    // Merge questionnaire answers into existing responses without overwriting internal ratings/prices
    const mergedResponses: HotelChecklistResponsesMap = existingHotel?.inspectionResponses
      ? { ...(existingHotel.inspectionResponses as HotelChecklistResponsesMap) }
      : {};

    if (input.contactPerson || input.contactPhone || input.contactEmail) {
      const contactLine = [input.contactPerson, input.contactPhone, input.contactEmail]
        .filter(Boolean)
        .join(" | ");
      mergeAnswer(mergedResponses, "contactPersonName", input.contactPerson || contactLine, contactLine);
    }

    // Check-in / Check-out
    mergeAnswer(mergedResponses, "checkInTime", input.checkInTime);
    mergeAnswer(mergedResponses, "checkOutTime", input.checkOutTime);

    // Room Inventory
    mergeAnswer(mergedResponses, "totalRoomsAvailable", input.totalRoomsAvailable, input.totalRoomsNotes);
    mergeAnswer(
      mergedResponses,
      "doubleRoomsAvailable",
      input.doubleRoomsAvailable,
      input.doubleRoomSize ? `Room size: ${input.doubleRoomSize}` : ""
    );
    mergeAnswer(
      mergedResponses,
      "doubleRoomsBlockable",
      input.doubleRoomsBlockable,
      input.doubleRoomsBlockableNotes
    );
    mergeAnswer(
      mergedResponses,
      "familyRoomsAvailable",
      input.familyRoomsAvailable,
      input.familyRoomSize ? `Room size: ${input.familyRoomSize}` : ""
    );
    mergeAnswer(
      mergedResponses,
      "familyRoomsBlockable",
      input.familyRoomsBlockable,
      input.familyRoomsBlockableNotes
    );
    mergeAnswer(
      mergedResponses,
      "suitesAvailable",
      input.suitesAvailable,
      input.suiteSize ? `Suite size: ${input.suiteSize}` : ""
    );
    mergeAnswer(
      mergedResponses,
      "suitesBlockable",
      input.suitesBlockable,
      input.suitesBlockableNotes
    );

    // Dining & Hotel Facilities
    mergeAnswer(
      mergedResponses,
      "restaurantAvailable",
      input.restaurantAvailable.choice,
      input.restaurantAvailable.details
    );
    mergeAnswer(
      mergedResponses,
      "breakfastIncluded",
      input.breakfastIncluded.choice === "Yes"
        ? "Yes — Buffet Breakfast Included"
        : input.breakfastIncluded.choice === "No"
          ? "No — Breakfast Charged Extra"
          : "",
      input.breakfastIncluded.details
    );
    mergeAnswer(
      mergedResponses,
      "busParkingAvailable",
      input.busParkingAvailable.choice === "Yes"
        ? "Yes — Dedicated Bus Parking Space"
        : input.busParkingAvailable.choice === "No"
          ? "No — Buses Cannot Access Easily"
          : "",
      input.busParkingAvailable.details
    );
    mergeAnswer(
      mergedResponses,
      "meetingRoomsLobby",
      input.meetingRoomsLobby.choice === "Yes"
        ? "Yes — Complimentary"
        : input.meetingRoomsLobby.choice === "No"
          ? "No"
          : "",
      input.meetingRoomsLobby.details
    );
    mergeAnswer(
      mergedResponses,
      "welcomeDeskLobby",
      input.welcomeDeskLobby.choice === "Yes"
        ? "Yes — Complimentary"
        : input.welcomeDeskLobby.choice === "No"
          ? "No"
          : "",
      input.welcomeDeskLobby.details
    );
    mergeAnswer(
      mergedResponses,
      "swimmingPoolAvailable",
      input.swimmingPoolAvailable.choice,
      input.swimmingPoolAvailable.details
    );

    if (input.additionalComments) {
      mergedResponses.hotelQuestionnaireComments = {
        value: input.additionalComments,
      };
    }

    const summary = computeHotelChecklistSummary(mergedResponses);
    const notesParts: string[] = [];
    if (existingHotel?.notes) notesParts.push(existingHotel.notes);
    if (input.hotelTypeNotes) notesParts.push(`Hotel type note: ${input.hotelTypeNotes}`);
    if (input.additionalComments) {
      notesParts.push(`Hotel Questionnaire Comments: ${input.additionalComments}`);
    }
    const combinedNotes = notesParts.length > 0 ? notesParts.join("\n\n") : null;

    // Pick a fallback system owner for brand-new hotel submissions
    let systemUserId = existingHotel?.createdById ?? null;
    if (!systemUserId) {
      const fallbackUser = await prisma.user.findFirst({
        where: {
          isActive: true,
          rolesAssigned: {
            some: { role: { code: { in: ["ICC", "ICCA", "SUPER_ADMIN", "ADMIN"] } } },
          },
        },
        orderBy: { createdAt: "asc" },
        select: { id: true },
      });
      if (!fallbackUser) {
        return NextResponse.json(
          {
            ok: false,
            error: {
              code: "INTERNAL_ERROR",
              message: "Unable to save submission at this time. Please contact the organizer.",
            },
          },
          { status: 500 }
        );
      }
      systemUserId = fallbackUser.id;
    }

    // Notify Rooming Coordinators & Coordinators (ICC, ICCA, RC, RCA)
    const teamRecipients = await prisma.user.findMany({
      where: {
        isActive: true,
        rolesAssigned: {
          some: {
            role: { code: { in: ["ICC", "ICCA", "RC", "RCA"] }, isActive: true },
          },
        },
      },
      select: { id: true },
    });
    const recipientIds = teamRecipients.map((u) => u.id);

    const forwarded = req.headers.get("x-forwarded-for");
    const ipAddress = forwarded ? forwarded.split(",")[0]?.trim() : req.headers.get("x-real-ip");
    const userAgent = req.headers.get("user-agent");

    const savedHotel = await prisma.$transaction(async (tx) => {
      let hotelId: string;

      if (existingHotel) {
        const updated = await tx.hotel.update({
          where: { id: existingHotel.id },
          data: {
            name: input.hotelName,
            address: input.address,
            area: input.address.slice(0, 120),
            category: input.hotelType as HotelCategory,
            ...(input.contactPerson ? { contactPerson: input.contactPerson } : {}),
            ...(input.contactPhone ? { contactPhone: input.contactPhone } : {}),
            ...(input.contactEmail ? { contactEmail: input.contactEmail } : {}),
            ...(summary.totalRoomsAvailable > 0 ? { totalRooms: summary.totalRoomsAvailable } : {}),
            ...(summary.totalBlockableRooms > 0
              ? { blockedRooms: summary.totalBlockableRooms }
              : {}),
            ...(existingHotel.status === "SHORTLISTED" ? { status: "PROPOSAL_RECEIVED" } : {}),
            notes: combinedNotes,
            inspectionResponses: mergedResponses as unknown as Prisma.InputJsonValue,
            inspectedAt: new Date(),
          },
          select: { id: true, name: true },
        });
        hotelId = updated.id;
      } else {
        const created = await tx.hotel.create({
          data: {
            name: input.hotelName,
            address: input.address,
            area: input.address.slice(0, 120),
            category: input.hotelType as HotelCategory,
            contactPerson: input.contactPerson || null,
            contactPhone: input.contactPhone || null,
            contactEmail: input.contactEmail || null,
            totalRooms: summary.totalRoomsAvailable,
            blockedRooms: summary.totalBlockableRooms,
            status: "PROPOSAL_RECEIVED",
            currency: "INR",
            notes: combinedNotes,
            inspectionResponses: mergedResponses as unknown as Prisma.InputJsonValue,
            inspectedAt: new Date(),
            createdById: systemUserId!,
          },
          select: { id: true, name: true },
        });
        hotelId = created.id;
      }

      if (recipientIds.length > 0) {
        const ts = Date.now();
        await tx.notification.createMany({
          data: recipientIds.map((recipientId) => ({
            recipientId,
            type: "HOTEL_QUESTIONNAIRE_SUBMITTED",
            title: `Hotel Questionnaire Received: ${input.hotelName}`,
            message: `${input.hotelName}${input.contactPerson ? ` (${input.contactPerson})` : ""} submitted the online Room Block Questionnaire (${summary.totalRoomsAvailable || 0} total rooms, ${summary.totalBlockableRooms || 0} blockable). Open Hotels to review.`,
            entityType: "HOTEL",
            entityId: hotelId,
            actionUrl: "/hotels",
            dedupeKey: `hotel-q:${hotelId}:${recipientId}:${ts}`,
          })),
          skipDuplicates: true,
        });
      }

      await recordActivityLog(
        {
          userId: systemUserId!,
          action: "HOTEL_QUESTIONNAIRE_SUBMITTED",
          entityType: "Hotel",
          entityId: hotelId,
          ipAddress,
          userAgent,
          metadata: {
            hotelName: input.hotelName,
            contactPerson: input.contactPerson || null,
            isUpdate: Boolean(existingHotel),
            totalRoomsAvailable: summary.totalRoomsAvailable,
            totalBlockableRooms: summary.totalBlockableRooms,
          },
        },
        tx
      );

      return { id: hotelId, name: input.hotelName };
    });

    if (recipientIds.length > 0) {
      await sendPushToUsers(recipientIds, {
        title: `Hotel Form Submitted: ${input.hotelName}`,
        body: `${summary.totalRoomsAvailable || 0} total rooms • ${summary.totalBlockableRooms || 0} blockable rooms. Tap to view in Hotels.`,
        url: "/hotels",
        tag: `hotel-q-${savedHotel.id}`,
        confidentiality: "INTERNAL",
      }).catch(() => {});
    }

    return NextResponse.json({
      ok: true,
      data: {
        submitted: true,
        hotelName: savedHotel.name,
      },
    });
  } catch (err) {
    console.error("[hotel-questionnaire] submit error:", err);
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "Something went wrong while saving your responses. Please try again.",
        },
      },
      { status: 500 }
    );
  }
}
