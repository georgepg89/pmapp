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
import { parseDigitsNumber } from "@/modules/surveys/sub-venue-spec";

const yesNoFieldSchema = z
  .object({
    choice: z.enum(["", "Yes", "No"]).default(""),
    details: z.string().trim().max(1000).default(""),
  })
  .default({ choice: "", details: "" });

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

  // 2. Check-In, Check-Out and Room Inventory (7-Night Min. / Flat Room Block)
  checkInTime: z.string().trim().max(300).default(""),
  checkInFlexible: z.enum(["", "Yes", "No"]).default(""),
  checkOutTime: z.string().trim().max(300).default(""),
  checkOutFlexible: z.enum(["", "Yes", "No"]).default(""),
  totalRoomsAvailable: z.string().trim().max(100).default(""),
  totalRoomsNotes: z.string().trim().max(300).default(""),

  singleRoomsAvailable: z.string().trim().max(100).default(""),
  singleRoomSize: z.string().trim().max(300).default(""),
  singleRoomsBlockable: z.string().trim().max(100).default(""),
  singleRoomsBlockableNotes: z.string().trim().max(300).default(""),
  singleRoomRate: z.string().trim().max(100).default(""),
  singleRoomGst: z.string().trim().max(50).default(""),

  doubleRoomsAvailable: z.string().trim().max(100).default(""),
  doubleRoomSize: z.string().trim().max(300).default(""),
  doubleRoomsBlockable: z.string().trim().max(100).default(""),
  doubleRoomsBlockableNotes: z.string().trim().max(300).default(""),
  doubleRoomRate: z.string().trim().max(100).default(""),
  doubleRoomGst: z.string().trim().max(50).default(""),

  familyRoomsAvailable: z.string().trim().max(100).default(""),
  familyRoomSize: z.string().trim().max(300).default(""),
  familyRoomsBlockable: z.string().trim().max(100).default(""),
  familyRoomsBlockableNotes: z.string().trim().max(300).default(""),
  familyRoomRate: z.string().trim().max(100).default(""),
  familyRoomGst: z.string().trim().max(50).default(""),

  suitesAvailable: z.string().trim().max(100).default(""),
  suiteSize: z.string().trim().max(300).default(""),
  suitesBlockable: z.string().trim().max(100).default(""),
  suitesBlockableNotes: z.string().trim().max(300).default(""),
  suiteRate: z.string().trim().max(100).default(""),
  suiteGst: z.string().trim().max(50).default(""),

  // 3. Dining and Hotel Facilities
  restaurantAvailable: yesNoFieldSchema,
  breakfastIncluded: yesNoFieldSchema,
  busParkingAvailable: yesNoFieldSchema,
  meetingRoomsLobby: yesNoFieldSchema,
  welcomeDeskLobby: yesNoFieldSchema,
  swimmingPoolAvailable: yesNoFieldSchema,

  // 4. Commercial & Room Block Terms (Fact Sheet Alignment)
  flatRoomBlock7Nights: yesNoFieldSchema,
  complimentaryRatio1to20: yesNoFieldSchema,
  commission10PercentOffer: yesNoFieldSchema,
  meetingPlannerPoints: yesNoFieldSchema,
  advanceOnlineBooking8to12Months: yesNoFieldSchema,

  // Date Window Preference Ranking
  dateWindowOption1: z.string().trim().max(200).default(""),
  dateWindowOption2: z.string().trim().max(200).default(""),
  dateWindowOption3: z.string().trim().max(200).default(""),
  dateWindowOption4: z.string().trim().max(200).default(""),

  additionalComments: z.string().trim().max(3000).default(""),
  submittedByName: z.string().trim().max(150).default(""),
  submittedByContact: z.string().trim().max(64).default(""),
  submissionDate: z.string().trim().max(40).default(""),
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

function mergeOfferedRateAndGst(
  existing: HotelChecklistResponsesMap,
  priceKey: string,
  gstKey: string,
  rate: string,
  gst: string
) {
  const cleanRate = rate.trim();
  const cleanGst = gst.trim().replace(/%/g, "").trim();
  if (cleanRate) {
    const prev = existing[priceKey];
    existing[priceKey] = {
      ...(prev ?? {}),
      secondaryValue: cleanRate,
      ...(cleanGst ? { comment: `GST: ${cleanGst}%` } : {}),
    } satisfies HotelAnswerEntry;
  }
  if (cleanGst) {
    mergeAnswer(existing, gstKey, cleanGst);
  }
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

    // Merge questionnaire answers into existing responses without overwriting internal ratings/online prices
    const mergedResponses: HotelChecklistResponsesMap = existingHotel?.inspectionResponses
      ? { ...(existingHotel.inspectionResponses as HotelChecklistResponsesMap) }
      : {};

    if (input.contactPerson || input.contactPhone || input.contactEmail) {
      const contactLine = [input.contactPerson, input.contactPhone, input.contactEmail]
        .filter(Boolean)
        .join(" | ");
      mergeAnswer(mergedResponses, "contactPersonName", input.contactPerson || contactLine, contactLine);
    }

    // Check-in / Check-out (with separate Flexible Yes/No)
    const checkInDisplay =
      input.checkInTime && input.checkInFlexible
        ? `${input.checkInTime} — ${input.checkInFlexible === "Yes" ? "Flexible" : "Strict"}`
        : input.checkInTime || (input.checkInFlexible ? `Flexible: ${input.checkInFlexible}` : "");
    mergeAnswer(
      mergedResponses,
      "checkInTime",
      checkInDisplay,
      input.checkInFlexible ? `Flexible: ${input.checkInFlexible}` : ""
    );
    mergeAnswer(mergedResponses, "checkInFlexible", input.checkInFlexible);

    const checkOutDisplay =
      input.checkOutTime && input.checkOutFlexible
        ? `${input.checkOutTime} — ${input.checkOutFlexible === "Yes" ? "Flexible" : "Strict"}`
        : input.checkOutTime || (input.checkOutFlexible ? `Flexible: ${input.checkOutFlexible}` : "");
    mergeAnswer(
      mergedResponses,
      "checkOutTime",
      checkOutDisplay,
      input.checkOutFlexible ? `Flexible: ${input.checkOutFlexible}` : ""
    );
    mergeAnswer(mergedResponses, "checkOutFlexible", input.checkOutFlexible);

    // Room Inventory + Rates & GST %
    mergeAnswer(mergedResponses, "totalRoomsAvailable", input.totalRoomsAvailable, input.totalRoomsNotes);

    mergeAnswer(
      mergedResponses,
      "singleRoomsAvailable",
      input.singleRoomsAvailable,
      input.singleRoomSize ? `Room size: ${input.singleRoomSize}` : ""
    );
    mergeAnswer(
      mergedResponses,
      "singleRoomsBlockable",
      input.singleRoomsBlockable,
      input.singleRoomsBlockableNotes
    );
    mergeOfferedRateAndGst(
      mergedResponses,
      "singleRoomPricesInr",
      "singleRoomGstPercent",
      input.singleRoomRate,
      input.singleRoomGst
    );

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
    mergeOfferedRateAndGst(
      mergedResponses,
      "doubleRoomPricesInr",
      "doubleRoomGstPercent",
      input.doubleRoomRate,
      input.doubleRoomGst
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
    mergeOfferedRateAndGst(
      mergedResponses,
      "familyRoomPricesInr",
      "familyRoomGstPercent",
      input.familyRoomRate,
      input.familyRoomGst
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
    mergeOfferedRateAndGst(
      mergedResponses,
      "suitePricesInr",
      "suiteGstPercent",
      input.suiteRate,
      input.suiteGst
    );

    // 3. Dining & Hotel Facilities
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

    // 4. Commercial & Room Block Terms (Fact Sheet Alignment)
    mergeAnswer(
      mergedResponses,
      "flatRoomBlock7Nights",
      input.flatRoomBlock7Nights.choice,
      input.flatRoomBlock7Nights.details
    );
    mergeAnswer(
      mergedResponses,
      "complimentaryRatio1to20",
      input.complimentaryRatio1to20.choice,
      input.complimentaryRatio1to20.details
    );
    mergeAnswer(
      mergedResponses,
      "commission10PercentOffer",
      input.commission10PercentOffer.choice,
      input.commission10PercentOffer.details
    );
    if (
      input.commission10PercentOffer.choice === "Yes" &&
      !mergedResponses.commissionRate?.value
    ) {
      mergeAnswer(
        mergedResponses,
        "commissionRate",
        input.commission10PercentOffer.details || "10% (or better)"
      );
    }
    mergeAnswer(
      mergedResponses,
      "meetingPlannerPoints",
      input.meetingPlannerPoints.choice,
      input.meetingPlannerPoints.details
    );
    mergeAnswer(
      mergedResponses,
      "advanceOnlineBooking8to12Months",
      input.advanceOnlineBooking8to12Months.choice,
      input.advanceOnlineBooking8to12Months.details
    );
    if (
      input.advanceOnlineBooking8to12Months.choice === "Yes" &&
      !mergedResponses.advanceBookingPeriod?.value
    ) {
      mergeAnswer(mergedResponses, "advanceBookingPeriod", "6–12 Months");
    }

    // Date Window Preference Ranking (Options 1 - 4)
    mergeAnswer(mergedResponses, "dateWindowOption1", input.dateWindowOption1);
    mergeAnswer(mergedResponses, "dateWindowOption2", input.dateWindowOption2);
    mergeAnswer(mergedResponses, "dateWindowOption3", input.dateWindowOption3);
    mergeAnswer(mergedResponses, "dateWindowOption4", input.dateWindowOption4);
    const rankedWindows = [
      input.dateWindowOption1 ? `1st: ${input.dateWindowOption1}` : "",
      input.dateWindowOption2 ? `2nd: ${input.dateWindowOption2}` : "",
      input.dateWindowOption3 ? `3rd: ${input.dateWindowOption3}` : "",
      input.dateWindowOption4 ? `4th: ${input.dateWindowOption4}` : "",
    ].filter(Boolean);
    if (rankedWindows.length > 0 && !mergedResponses.availableStayDates?.comment) {
      mergeAnswer(mergedResponses, "availableStayDates", "", `Ranked Windows: ${rankedWindows.join(" | ")}`);
    }

    if (input.additionalComments) {
      mergedResponses.hotelQuestionnaireComments = {
        value: input.additionalComments,
      };
    }

    // Submission Details
    mergeAnswer(mergedResponses, "questionnaireSubmittedByName", input.submittedByName);
    mergeAnswer(mergedResponses, "questionnaireSubmittedByContact", input.submittedByContact);
    mergeAnswer(mergedResponses, "questionnaireSubmissionDate", input.submissionDate);

    const effectiveContactPerson = input.contactPerson || input.submittedByName;
    const effectiveContactPhone = input.contactPhone || input.submittedByContact;
    if (
      (effectiveContactPerson || effectiveContactPhone || input.contactEmail) &&
      !mergedResponses.contactPersonName?.value
    ) {
      const contactLine = [effectiveContactPerson, effectiveContactPhone, input.contactEmail]
        .filter(Boolean)
        .join(" | ");
      mergeAnswer(
        mergedResponses,
        "contactPersonName",
        effectiveContactPerson || contactLine,
        contactLine
      );
    }

    const summary = computeHotelChecklistSummary(mergedResponses);
    const syncedRate =
      summary.doubleOfferedInr > 0
        ? summary.doubleOfferedInr
        : summary.singleOfferedInr > 0
          ? summary.singleOfferedInr
          : 0;
    const syncedGstNum = parseDigitsNumber(
      summary.doubleGstPercent || summary.singleGstPercent || summary.familyGstPercent || summary.suiteGstPercent
    );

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
            ...(effectiveContactPerson ? { contactPerson: effectiveContactPerson } : {}),
            ...(effectiveContactPhone ? { contactPhone: effectiveContactPhone } : {}),
            ...(input.contactEmail ? { contactEmail: input.contactEmail } : {}),
            ...(summary.totalRoomsAvailable > 0 ? { totalRooms: summary.totalRoomsAvailable } : {}),
            ...(summary.totalBlockableRooms > 0
              ? { blockedRooms: summary.totalBlockableRooms }
              : {}),
            ...(syncedRate > 0 ? { ratePerNight: new Prisma.Decimal(syncedRate) } : {}),
            ...(syncedGstNum > 0 && syncedGstNum <= 100
              ? { gstPercent: new Prisma.Decimal(syncedGstNum) }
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
            contactPerson: effectiveContactPerson || null,
            contactPhone: effectiveContactPhone || null,
            contactEmail: input.contactEmail || null,
            totalRooms: summary.totalRoomsAvailable,
            blockedRooms: summary.totalBlockableRooms,
            nights: 7,
            ...(syncedRate > 0 ? { ratePerNight: new Prisma.Decimal(syncedRate) } : {}),
            ...(syncedGstNum > 0 && syncedGstNum <= 100
              ? { gstPercent: new Prisma.Decimal(syncedGstNum) }
              : {}),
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
            message: `${input.hotelName}${effectiveContactPerson ? ` (${effectiveContactPerson})` : ""} submitted the online Room Block Questionnaire (${summary.totalRoomsAvailable || 0} total rooms, ${summary.totalBlockableRooms || 0} blockable). Open Hotels to review.`,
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
