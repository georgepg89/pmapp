import { Prisma, SubVenueType, VenueType } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { nextReferenceNumber, prisma } from "@/lib/db/prisma";
import { recordActivityLog } from "@/lib/audit/logger";
import { sendPushToUsers } from "@/lib/push/web-push";
import { verifyVenueQuestionnaireToken } from "@/lib/surveys/venue-questionnaire-token";
import {
  computeSubVenueTotals,
  parseDigitsNumber,
  type SubVenueResponsesMap,
  type SubVenueTypeCode,
  type VenueGeneralDetails,
} from "@/modules/surveys/sub-venue-spec";

const str = (max = 1000) => z.string().trim().max(max).default("");

const venueQuestionnaireSchema = z.object({
  surveyId: z.string().uuid().optional().nullable().or(z.literal("")),
  sig: z.string().max(64).optional().nullable().or(z.literal("")),
  website: z.string().max(200).optional().default(""), // honeypot

  // 1. Venue Details
  venueName: z.string().trim().min(2, "Please enter the name of the venue").max(200),
  address: z.string().trim().min(3, "Please enter the venue address / location").max(300),
  inspectionDateTime: str(120),
  contactPerson: str(200),
  contactComments: str(500),
  availableDates: str(300),
  venueType: z.enum(["INDOOR_HALL", "EXHIBITION_HALL", "OUTDOOR"]).default("INDOOR_HALL"),
  venueTypeDetails: str(300),
  venueTypeComments: str(500),
  subVenueName: str(180),

  // 2. Sub Venue 1 (Indoor / Outdoor / Exhibition Hall)
  usableArea: str(120),
  usableAreaComments: str(500),
  entryExitDoors: str(120),
  entryExitDoorsComments: str(500),
  hallLayout: str(120),
  hallLayoutDetails: str(300),
  liftsElevators: str(500),
  wifiAvailable: str(500),
  internetCostInr: str(120),
  internetCostComments: str(500),
  acAvailable: str(500),
  acObservations: str(500),
  audioPaAvailable: str(500),
  videoProjectionAvailable: str(500),
  floorTypeCondition: str(500),
  acousticsSoundproofing: str(500),
  powerBackup: str(500),
  roofType: str(120),
  roofTypeDetails: str(300),
  roofWallsCondition: str(120),
  roofWallsDetails: str(300),
  fixedSeatsAvailable: str(500),
  movableChairsAvailable: str(500),
  greenRoomsCount: str(120),
  greenRoomsComments: str(500),
  additionalRoomsAvailable: str(500),
  additionalRoomsComments: str(500),
  stageSizeMetres: str(300),
  stageSizeComments: str(500),
  stageFacingLights: str(500),
  mensToiletsCount: str(120),
  mensToiletsComments: str(500),
  womensToiletsCount: str(120),
  womensToiletsComments: str(500),
  portableToiletsSpace: str(500),
  toiletObservations: str(500),
  waterSupplyAvailable: str(500),
  waterObservations: str(500),
  lobbySecurityArea: str(500),
  vehicleDropOff: str(500),
  vehicleDropOffComments: str(500),
  parkingDistance: str(300),
  parkingDistanceComments: str(500),
  parkingCapacity: str(300),
  parkingComments: str(500),
  additionalParkingLocation: str(500),
  additionalParkingComments: str(500),
  officeConferenceRooms: str(500),
  storageRooms: str(500),
  immediateSurroundings: str(500),
  emergencyAssembly: str(500),
  fireFirstAidSafety: str(500),
  cleaningHousekeeping: str(500),

  // 3. Rental & Cost Summary of Sub Venue 1
  quotedRentalInr: str(200),
  quotedRentalComments: str(500),
  includedInRental: str(1000),
  excludedFromRental: str(1000),
  taxesDepositsCharges: str(1000),
  totalEstimatedCostInr: str(200),

  // 4. Submission Details
  submittedByName: str(150),
  submittedByContact: str(64),
  submissionDate: str(40),
});

function setAns(map: SubVenueResponsesMap, key: string, value: string, comment?: string) {
  const v = value.trim();
  const c = (comment ?? "").trim();
  if (!v && !c) return;
  map[key] = {
    ...(v ? { value: v } : {}),
    ...(c ? { comment: c } : {}),
  };
}

export async function POST(req: NextRequest) {
  try {
    const raw = await req.json();
    const parsed = venueQuestionnaireSchema.safeParse(raw);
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
    if (input.website.trim() !== "") {
      return NextResponse.json({ ok: true, data: { submitted: true } });
    }

    const targetSurveyId = input.surveyId?.trim() || "";
    const targetSig = input.sig?.trim() || "";
    let existingSurvey: {
      id: string;
      referenceNo: string;
      title: string;
      ownerId: string;
      inspectionDetails: Prisma.JsonValue | null;
      subVenues: Array<{ id: string; sortOrder: number }>;
    } | null = null;

    if (targetSurveyId) {
      if (!verifyVenueQuestionnaireToken(targetSurveyId, targetSig)) {
        return NextResponse.json(
          {
            ok: false,
            error: {
              code: "FORBIDDEN",
              message: "Invalid or expired venue questionnaire link. Please request a fresh link.",
            },
          },
          { status: 403 }
        );
      }
      existingSurvey = await prisma.survey.findFirst({
        where: { id: targetSurveyId, deletedAt: null },
        select: {
          id: true,
          referenceNo: true,
          title: true,
          ownerId: true,
          inspectionDetails: true,
          subVenues: {
            where: { deletedAt: null },
            select: { id: true, sortOrder: true },
            orderBy: { sortOrder: "asc" },
          },
        },
      });
      if (!existingSurvey) {
        return NextResponse.json(
          {
            ok: false,
            error: { code: "NOT_FOUND", message: "Venue record was not found." },
          },
          { status: 404 }
        );
      }
    }

    // Build Sub-Venue responses map matching sub-venue-spec.ts keys
    const responses: SubVenueResponsesMap = {};
    setAns(responses, "usableAreaSqFt", input.usableArea, input.usableAreaComments);
    setAns(responses, "entryExitDoors", input.entryExitDoors, input.entryExitDoorsComments);
    setAns(responses, "hallLayout", input.hallLayout, input.hallLayoutDetails);
    setAns(responses, "liftsElevators", input.liftsElevators);
    setAns(responses, "wifiAvailable", input.wifiAvailable);
    setAns(responses, "costInternetInr", input.internetCostInr, input.internetCostComments);
    setAns(responses, "acAvailable", input.acAvailable, input.acObservations);
    setAns(responses, "audioPaAvailable", input.audioPaAvailable);
    setAns(responses, "videoProjectionAvailable", input.videoProjectionAvailable);
    setAns(responses, "floorTypeCondition", input.floorTypeCondition);
    setAns(responses, "acousticsSoundproofing", input.acousticsSoundproofing);
    setAns(responses, "powerBackup", input.powerBackup);
    setAns(responses, "roofType", input.roofType, input.roofTypeDetails);
    setAns(responses, "roofWallsCondition", input.roofWallsCondition, input.roofWallsDetails);
    setAns(responses, "fixedSeatsAvailable", input.fixedSeatsAvailable);
    setAns(responses, "movableChairsAvailable", input.movableChairsAvailable);
    setAns(responses, "greenRoomsCount", input.greenRoomsCount, input.greenRoomsComments);
    setAns(
      responses,
      "additionalRoomsAvailable",
      input.additionalRoomsAvailable,
      input.additionalRoomsComments
    );
    setAns(responses, "stageSizeMetres", input.stageSizeMetres, input.stageSizeComments);
    setAns(responses, "stageFacingLights", input.stageFacingLights);
    setAns(responses, "mensToiletsCount", input.mensToiletsCount, input.mensToiletsComments);
    setAns(responses, "womensToiletsCount", input.womensToiletsCount, input.womensToiletsComments);
    setAns(responses, "portableToiletsSpace", input.portableToiletsSpace, input.toiletObservations);
    setAns(responses, "waterSupplyAvailable", input.waterSupplyAvailable, input.waterObservations);
    setAns(responses, "lobbySecurityArea", input.lobbySecurityArea);
    setAns(responses, "vehicleDropOff", input.vehicleDropOff, input.vehicleDropOffComments);
    setAns(responses, "parkingDistance", input.parkingDistance, input.parkingDistanceComments);
    setAns(responses, "parkingCapacityCars", input.parkingCapacity, input.parkingComments);
    setAns(
      responses,
      "additionalParkingLocation",
      input.additionalParkingLocation,
      input.additionalParkingComments
    );
    setAns(responses, "officeConferenceRooms", input.officeConferenceRooms);
    setAns(responses, "storageRooms", input.storageRooms);
    setAns(responses, "immediateSurroundings", input.immediateSurroundings);
    setAns(responses, "emergencyAssembly", input.emergencyAssembly);
    setAns(responses, "fireFirstAidSafety", input.fireFirstAidSafety);
    setAns(responses, "cleaningHousekeeping", input.cleaningHousekeeping);

    // Rental & Cost Summary
    setAns(responses, "quotedRentalInr", input.quotedRentalInr, input.quotedRentalComments);
    setAns(responses, "includedInRental", input.includedInRental);
    setAns(responses, "excludedFromRental", input.excludedFromRental);
    setAns(responses, "taxesDepositsChargesInr", input.taxesDepositsCharges);
    if (input.totalEstimatedCostInr) {
      setAns(responses, "venueQuestionnaireTotalCostInr", input.totalEstimatedCostInr);
    }

    const subTypeCode = input.venueType as SubVenueTypeCode;
    const summary = computeSubVenueTotals(subTypeCode, responses);
    const manualTotalCost = parseDigitsNumber(input.totalEstimatedCostInr);
    const finalTotalCost =
      manualTotalCost > 0 ? manualTotalCost : summary.totalEstimatedCostInr;

    const existingGeneral =
      (existingSurvey?.inspectionDetails as VenueGeneralDetails | null) ?? {};
    const effectiveContactName = input.contactPerson || input.submittedByName;
    const mergedGeneral: VenueGeneralDetails = {
      ...existingGeneral,
      ...(input.inspectionDateTime ? { inspectionDateTime: input.inspectionDateTime } : {}),
      ...(effectiveContactName ? { contactPersonName: effectiveContactName } : {}),
      ...(input.contactComments || input.submittedByContact
        ? {
            contactPersonComments: [input.contactComments, input.submittedByContact]
              .filter(Boolean)
              .join(" • "),
          }
        : {}),
      ...(input.availableDates ? { availableDates: input.availableDates } : {}),
      ...(input.submittedByName ? { submittedByName: input.submittedByName } : {}),
      ...(input.submittedByContact ? { submittedByContact: input.submittedByContact } : {}),
      ...(input.submissionDate ? { submissionDate: input.submissionDate } : {}),
      ...(input.venueTypeDetails || input.venueTypeComments
        ? {
            generalVenueComments: [
              input.venueTypeDetails,
              input.venueTypeComments,
            ]
              .filter(Boolean)
              .join(" — "),
          }
        : {}),
    };

    // Fallback system owner for brand-new venue submissions
    let systemUserId = existingSurvey?.ownerId ?? null;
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

    const teamRecipients = await prisma.user.findMany({
      where: {
        isActive: true,
        rolesAssigned: {
          some: {
            role: { code: { in: ["ICC", "ICCA", "CN", "CNA"] }, isActive: true },
          },
        },
      },
      select: { id: true },
    });
    const recipientIds = teamRecipients.map((u) => u.id);

    const mappedVenueType: VenueType =
      input.venueType === "OUTDOOR" ? VenueType.OUTDOOR : VenueType.INDOOR;
    const nextSortOrder = existingSurvey ? existingSurvey.subVenues.length : 0;
    const subVenueLabel =
      input.subVenueName.trim() ||
      (nextSortOrder === 0 ? "Sub Venue 1" : `Sub Venue ${nextSortOrder + 1}`);

    const forwarded = req.headers.get("x-forwarded-for");
    const ipAddress = forwarded ? forwarded.split(",")[0]?.trim() : req.headers.get("x-real-ip");
    const userAgent = req.headers.get("user-agent");

    const saved = await prisma.$transaction(async (tx) => {
      let surveyId: string;
      let referenceNo: string;

      if (existingSurvey) {
        await tx.survey.update({
          where: { id: existingSurvey.id },
          data: {
            title: input.venueName,
            address: input.address,
            locationName: input.address.slice(0, 180),
            inspectionDetails: mergedGeneral as unknown as Prisma.InputJsonValue,
            ...(summary.parkingCars > 0 ? { parkingCapacity: summary.parkingCars } : {}),
          },
        });
        surveyId = existingSurvey.id;
        referenceNo = existingSurvey.referenceNo;
      } else {
        referenceNo = await nextReferenceNumber(tx, "SRV");
        const created = await tx.survey.create({
          data: {
            referenceNo,
            title: input.venueName,
            locationName: input.address.slice(0, 180),
            address: input.address,
            city: "Kochi",
            country: "India",
            venueType: mappedVenueType,
            parkingCapacity: summary.parkingCars > 0 ? summary.parkingCars : null,
            surveyDate: new Date(),
            ownerId: systemUserId!,
            createdById: systemUserId!,
            status: "IN_PROGRESS",
            priority: "MEDIUM",
            confidentiality: "INTERNAL",
            inspectionDetails: mergedGeneral as unknown as Prisma.InputJsonValue,
          },
          select: { id: true },
        });
        surveyId = created.id;
      }

      await tx.venueSubInspection.create({
        data: {
          surveyId,
          name: subVenueLabel,
          subVenueType: input.venueType as SubVenueType,
          sortOrder: nextSortOrder,
          isSelectedForEvent: true,
          usableAreaSqFt:
            summary.usableAreaSqFt > 0 ? new Prisma.Decimal(summary.usableAreaSqFt) : null,
          seatingCapacity: summary.seatingCapacity > 0 ? summary.seatingCapacity : null,
          parkingCapacity: summary.parkingCars > 0 ? summary.parkingCars : null,
          quotedRentalInr: new Prisma.Decimal(summary.quotedRentalInr),
          additionalCostInr: new Prisma.Decimal(summary.addonCostsInr + summary.taxesAndFeesInr),
          totalEstimatedCostInr: new Prisma.Decimal(finalTotalCost),
          responses: responses as unknown as Prisma.InputJsonValue,
          inspectedAt: new Date(),
        },
      });

      if (recipientIds.length > 0) {
        const ts = Date.now();
        await tx.notification.createMany({
          data: recipientIds.map((recipientId) => ({
            recipientId,
            type: "VENUE_QUESTIONNAIRE_SUBMITTED",
            title: `Venue Questionnaire Received: ${input.venueName}`,
            message: `${input.venueName}${effectiveContactName ? ` (${effectiveContactName})` : ""} submitted the online Venue Questionnaire (${subVenueLabel}). Open Venues to review.`,
            entityType: "SURVEY",
            entityId: surveyId,
            actionUrl: `/surveys/${surveyId}?tab=checklist`,
            dedupeKey: `venue-q:${surveyId}:${recipientId}:${ts}`,
          })),
          skipDuplicates: true,
        });
      }

      await recordActivityLog(
        {
          userId: systemUserId!,
          action: "VENUE_QUESTIONNAIRE_SUBMITTED",
          entityType: "Survey",
          entityId: surveyId,
          ipAddress,
          userAgent,
          metadata: {
            referenceNo,
            venueName: input.venueName,
            subVenueName: subVenueLabel,
            isUpdate: Boolean(existingSurvey),
          },
        },
        tx
      );

      return { id: surveyId, referenceNo, venueName: input.venueName };
    });

    if (recipientIds.length > 0) {
      await sendPushToUsers(recipientIds, {
        title: `Venue Form Submitted: ${input.venueName}`,
        body: `${subVenueLabel} questionnaire received. Tap to review in Project Kochi.`,
        url: `/surveys/${saved.id}?tab=checklist`,
        tag: `venue-q-${saved.id}`,
        confidentiality: "INTERNAL",
      }).catch(() => {});
    }

    return NextResponse.json({
      ok: true,
      data: {
        submitted: true,
        venueName: saved.venueName,
      },
    });
  } catch (err) {
    console.error("[venue-questionnaire] submit error:", err);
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
