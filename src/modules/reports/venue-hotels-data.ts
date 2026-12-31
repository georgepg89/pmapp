import type { AuthenticatedActor } from "@/lib/auth/session";
import { canAccessConfidentialRecord } from "@/lib/authz/permissions";
import { prisma } from "@/lib/db/prisma";
import { assertCanAccessSurvey } from "@/modules/surveys/service";
import {
  computeCombinedSubVenuesSummary,
  formatIndianFigures,
  getSectionsForSubVenueType,
  parseDigitsNumber,
  SUB_VENUE_TYPE_LABELS,
  type SubVenueComputedTotals,
  type SubVenueResponsesMap,
  type SubVenueTypeCode,
  type VenueGeneralDetails,
} from "@/modules/surveys/sub-venue-spec";
import {
  computeHotelChecklistSummary,
  formatHotelTypeLabel,
  HOTEL_CHECKLIST_SECTIONS,
  type HotelChecklistResponsesMap,
  type HotelChecklistSummary,
} from "@/modules/hotels/hotel-checklist-spec";

export interface ReportAttributeRow {
  key: string;
  label: string;
  value: string;
  comment?: string;
  costLabel?: string;
  costInr?: number;
}

export interface ReportSectionGroup {
  id: string;
  title: string;
  rows: ReportAttributeRow[];
}

export interface ReportAttachmentItem {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  isImage: boolean;
  uploadedByName: string;
  createdAt: string;
  inlineUrl: string;
  downloadUrl: string;
  entityLabel?: string;
}

export interface ResolvedHotelVenueDistance {
  distanceKmLabel: string;
  distanceKmNum: number | null;
  transportMode: string;
  travelTimeLabel: string;
  travelTimeMin: number | null;
  comment: string;
}

export interface ReportSubVenueItem {
  id: string;
  name: string;
  subVenueType: SubVenueTypeCode;
  subVenueTypeLabel: string;
  isSelectedForEvent: boolean;
  totals: SubVenueComputedTotals;
  advantages: string;
  disadvantages: string;
  inspectedByName: string | null;
  updatedAt: string;
  sections: ReportSectionGroup[];
}

export interface ReportHotelExtraDetails {
  visitDateTime: string;
  teamResponsiveness: string;
  decisionMakerStatus: string;
  nearbyHotels: string;
  checkInTime: string;
  checkOutTime: string;
  singleRoomsAvailable: string;
  doubleRoomsAvailable: string;
  familyRoomsAvailable: string;
  suitesAvailable: string;
  maxGuestsPerRoom: string;
  extraBedsAvailable: string;
  extraBedChargeInr: string;
  connectingRoomsAvailable: string;
  connectingRoomPairsCount: string;
  roomConcerns: string;
  restaurantAvailable: string;
  meetingRoomsLobby: string;
  swimmingPoolAvailable: string;
  flatRoomBlock7Nights: string;
  complimentaryRatio1to20: string;
  commission10PercentOffer: string;
  meetingPlannerPoints: string;
  advanceOnlineBooking8to12Months: string;
  dateWindowPreferences: string;
  paymentMethods: string;
  advanceBookingPeriod: string;
  minPaymentDays: string;
  photographsTaken: string;
}

export interface ReportHotelItem {
  id: string;
  name: string;
  category: string;
  categoryLabel: string;
  area: string;
  address: string;
  status: string;
  statusLabel: string;
  contactPerson: string;
  contactPhone: string;
  contactEmail: string;
  notes: string;
  mealPlan: string;
  distanceToThisVenue: ResolvedHotelVenueDistance;
  summary: HotelChecklistSummary;
  details: ReportHotelExtraDetails;
  sections: ReportSectionGroup[];
  photos: ReportAttachmentItem[];
  documents: ReportAttachmentItem[];
}

export interface ReportHighlightItem {
  source: string;
  title: string;
  detail?: string;
}

export interface VenueHotelsReportData {
  generatedAtIso: string;
  preparedBy: string;
  venue: {
    id: string;
    referenceNo: string;
    title: string;
    locationName: string;
    address: string;
    city: string;
    state: string | null;
    country: string;
    venueType: string;
    distanceFromAirportKm: string | null;
    surveyDate: string;
    status: string;
    description: string | null;
    overallEvaluation: string | null;
    ownerName: string;
    createdByName: string;
    updatedByName: string | null;
    updatedAt: string;
    availableDatesLabel: string;
    visitDetails: VenueGeneralDetails;
  };
  combined: {
    selectedCount: number;
    totalCount: number;
    selectedNames: string[];
    totalSeatingCapacity: number;
    planningCapacity80: number;
    totalUsableAreaSqFt: number;
    totalTentAreaSqFt: number;
    totalParkingCars: number;
    totalAdditionalChairs: number;
    totalMensToilets: number;
    totalWomensToilets: number;
    totalGreenRooms: number;
    totalQuotedRentalInr: number;
    totalAddonCostsInr: number;
    totalTaxesAndFeesInr: number;
    totalAdditionalCostInr: number;
    grandTotalInr: number;
  };
  subVenues: ReportSubVenueItem[];
  advantages: ReportHighlightItem[];
  disadvantages: ReportHighlightItem[];
  risksAndOpportunities: Array<ReportHighlightItem & { type: string }>;
  hotels: ReportHotelItem[];
  hotelTotals: {
    totalHotels: number;
    activeHotels: number;
    totalBlockableRooms: number;
    totalSingleBlockable: number;
    totalDoubleBlockable: number;
    totalFamilyBlockable: number;
    totalSuiteBlockable: number;
    avgDoubleOfferedInr: number | null;
    minDoubleOfferedInr: number | null;
    maxDoubleOfferedInr: number | null;
  };
  venuePhotos: ReportAttachmentItem[];
  venueDocuments: ReportAttachmentItem[];
}

export function formatVenueAvailableDates(details: VenueGeneralDetails): string {
  const ranges = details.availableDateRanges?.filter(
    (r) => r.from.trim() !== "" || r.to.trim() !== ""
  );
  const rangesText =
    ranges && ranges.length > 0
      ? ranges
          .map((r) => (r.from && r.to ? `${r.from} to ${r.to}` : r.from || r.to))
          .join("; ")
      : details.availableDateFrom && details.availableDateTo
        ? `${details.availableDateFrom} to ${details.availableDateTo}`
        : details.availableDateFrom || "";
  return [rangesText, details.availableDates || ""].filter(Boolean).join(" • ") || "—";
}

function cleanStr(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return "";
  return String(val).trim();
}

function formatInrValue(raw: string | number | null | undefined): string {
  const str = cleanStr(raw);
  if (!str) return "";
  const formatted = formatIndianFigures(str);
  return formatted ? `Rs. ${formatted}` : str;
}

export function extractSubVenueReportSections(
  type: SubVenueTypeCode,
  responses: SubVenueResponsesMap | null | undefined
): ReportSectionGroup[] {
  const safe = responses ?? {};
  const specs = getSectionsForSubVenueType(type);
  const groups: ReportSectionGroup[] = [];

  for (const sec of specs) {
    const rows: ReportAttributeRow[] = [];
    for (const q of sec.questions) {
      // Advantages & disadvantages are highlighted separately in executive blocks too
      if (q.key === "keyAdvantages" || q.key === "keyDisadvantages") continue;

      const entry = safe[q.key];
      const rawVal = cleanStr(entry?.value);
      const comment = cleanStr(entry?.comment);
      const costRaw = q.costKey ? cleanStr(safe[q.costKey]?.value) : "";
      const costNum = costRaw ? Math.round(parseDigitsNumber(costRaw)) : 0;

      if (!rawVal && !comment && costNum <= 0) continue;

      let displayVal = rawVal;
      if (q.inputType === "inr" && rawVal) {
        displayVal = formatInrValue(rawVal);
      } else if (q.inputType === "number" && rawVal && q.unit) {
        const prettyNum = rawVal.includes("-") ? rawVal : formatIndianFigures(rawVal) || rawVal;
        displayVal = `${prettyNum} ${q.unit}`;
      }

      rows.push({
        key: q.key,
        label: q.label,
        value: displayVal || (costNum > 0 ? "Cost Recorded" : "See notes"),
        comment: comment || undefined,
        costLabel: q.costLabel,
        costInr: costNum > 0 ? costNum : undefined,
      });
    }

    if (rows.length > 0) {
      groups.push({
        id: sec.id,
        title: sec.title,
        rows,
      });
    }
  }

  return groups;
}

export function resolveHotelDistanceForVenue(params: {
  surveyId: string;
  surveyTitle: string;
  responses: HotelChecklistResponsesMap | null | undefined;
  fallbackDistanceKm: number | null;
  fallbackTravelMinutes: number | null;
}): ResolvedHotelVenueDistance {
  const safe = params.responses ?? {};
  const additional = safe.additionalVenueDistances?.venueDistances ?? [];

  // 1. Check additionalVenueDistances for an exact surveyId or venueName match
  const matchedAdditional = additional.find(
    (entry) =>
      (entry.surveyId && entry.surveyId === params.surveyId) ||
      (entry.venueName &&
        entry.venueName.trim().toLowerCase() === params.surveyTitle.trim().toLowerCase())
  );

  if (matchedAdditional) {
    const distRaw = cleanStr(matchedAdditional.distanceKm);
    const timeRaw = cleanStr(matchedAdditional.travelTimeMinutes);
    return {
      distanceKmLabel: distRaw ? `${distRaw} km` : "—",
      distanceKmNum: distRaw ? parseDigitsNumber(distRaw) : null,
      transportMode: cleanStr(matchedAdditional.transportMode) || "—",
      travelTimeLabel: timeRaw ? `${timeRaw} min` : "—",
      travelTimeMin: timeRaw ? Math.round(parseDigitsNumber(timeRaw)) : null,
      comment: cleanStr(matchedAdditional.comment),
    };
  }

  // 2. Check primary distance block if it targets this venue (or has no specific venue set)
  const primaryVenueId = cleanStr(safe.primaryDistanceVenue?.value);
  const usePrimary =
    !primaryVenueId ||
    primaryVenueId === params.surveyId ||
    primaryVenueId.toLowerCase() === params.surveyTitle.trim().toLowerCase();

  if (usePrimary) {
    const distRaw = cleanStr(safe.distanceKm?.value);
    const timeRaw = cleanStr(safe.travelTimeMinutes?.value);
    const modeRaw = cleanStr(safe.transportModes?.value);
    const comment = [
      cleanStr(safe.distanceKm?.comment),
      cleanStr(safe.transportModes?.comment),
      cleanStr(safe.travelTimeMinutes?.comment),
    ]
      .filter(Boolean)
      .join(" • ");

    const finalDistNum = distRaw
      ? parseDigitsNumber(distRaw)
      : params.fallbackDistanceKm;
    const finalTimeMin = timeRaw
      ? Math.round(parseDigitsNumber(timeRaw))
      : params.fallbackTravelMinutes;

    return {
      distanceKmLabel: distRaw
        ? `${distRaw} km`
        : params.fallbackDistanceKm != null
          ? `${params.fallbackDistanceKm} km`
          : "—",
      distanceKmNum: finalDistNum,
      transportMode: modeRaw || "—",
      travelTimeLabel: timeRaw
        ? `${timeRaw} min`
        : params.fallbackTravelMinutes != null
          ? `${params.fallbackTravelMinutes} min`
          : "—",
      travelTimeMin: finalTimeMin,
      comment,
    };
  }

  // 3. Fallback to hotel columns (when primary distance belongs to a different venue)
  return {
    distanceKmLabel:
      params.fallbackDistanceKm != null ? `${params.fallbackDistanceKm} km` : "—",
    distanceKmNum: params.fallbackDistanceKm,
    transportMode: "—",
    travelTimeLabel:
      params.fallbackTravelMinutes != null ? `${params.fallbackTravelMinutes} min` : "—",
    travelTimeMin: params.fallbackTravelMinutes,
    comment: "",
  };
}

export function extractHotelReportSections(
  responses: HotelChecklistResponsesMap | null | undefined,
  venueDistance: ResolvedHotelVenueDistance
): ReportSectionGroup[] {
  const safe = responses ?? {};
  const groups: ReportSectionGroup[] = [];

  for (const sec of HOTEL_CHECKLIST_SECTIONS) {
    const rows: ReportAttributeRow[] = [];

    for (const q of sec.questions) {
      if (q.key === "primaryDistanceVenue" || q.key === "additionalVenueDistances") {
        continue;
      }

      if (q.key === "distanceKm") {
        if (venueDistance.distanceKmLabel !== "—") {
          rows.push({
            key: q.key,
            label: q.label,
            value: venueDistance.distanceKmLabel,
            comment: venueDistance.comment || undefined,
          });
        }
        continue;
      }
      if (q.key === "transportModes") {
        if (venueDistance.transportMode !== "—") {
          rows.push({
            key: q.key,
            label: q.label,
            value: venueDistance.transportMode,
          });
        }
        continue;
      }
      if (q.key === "travelTimeMinutes") {
        if (venueDistance.travelTimeLabel !== "—") {
          rows.push({
            key: q.key,
            label: q.label,
            value: venueDistance.travelTimeLabel,
          });
        }
        continue;
      }

      const entry = safe[q.key];
      const rawVal = cleanStr(entry?.value);
      const secVal = cleanStr(entry?.secondaryValue);
      const comment = cleanStr(entry?.comment);

      if (q.inputType === "daterange") {
        const ranges = entry?.ranges?.filter(
          (r) => r.from.trim() !== "" || r.to.trim() !== ""
        );
        const rangeText =
          ranges && ranges.length > 0
            ? ranges
                .map((r) => (r.from && r.to ? `${r.from} to ${r.to}` : r.from || r.to))
                .join("; ")
            : rawVal && secVal
              ? `${rawVal} to ${secVal}`
              : rawVal;
        if (!rangeText && !comment) continue;
        rows.push({
          key: q.key,
          label: q.label,
          value: rangeText || "See notes",
          comment: comment || undefined,
        });
        continue;
      }

      if (q.inputType === "inr_pair") {
        if (!rawVal && !secVal && !comment) continue;
        const parts: string[] = [];
        if (rawVal) parts.push(`Online: ${formatInrValue(rawVal)}`);
        if (secVal) parts.push(`Offered: ${formatInrValue(secVal)}`);
        rows.push({
          key: q.key,
          label: q.label,
          value: parts.join(" | ") || "See notes",
          comment: comment || undefined,
        });
        continue;
      }

      if (!rawVal && !comment) continue;

      let displayVal = rawVal;
      if (q.inputType === "number" && rawVal && q.unit) {
        if (q.unit.includes("₹")) {
          displayVal = `${formatInrValue(rawVal)} / night`;
        } else {
          const pretty = rawVal.includes("-") ? rawVal : formatIndianFigures(rawVal) || rawVal;
          displayVal = `${pretty} ${q.unit}`;
        }
      }

      rows.push({
        key: q.key,
        label: q.label,
        value: displayVal || "See notes",
        comment: comment || undefined,
      });
    }

    if (rows.length > 0) {
      groups.push({ id: sec.id, title: sec.title, rows });
    }
  }

  return groups;
}

function splitPoints(raw: string): string[] {
  return raw
    .split(/\r?\n|(?<=\.)\s+(?=[A-Z0-9•-])/)
    .map((line) => line.replace(/^[\s•\-*\d.)]+/, "").trim())
    .filter((line) => line.length > 0);
}

export async function getVenueHotelsReportData(
  actor: AuthenticatedActor,
  surveyId: string
): Promise<VenueHotelsReportData | null> {
  await assertCanAccessSurvey(actor, surveyId, "view");

  const [survey, linkedHotels, rawVenueAttachments] = await Promise.all([
    prisma.survey.findFirst({
      where: { id: surveyId, deletedAt: null },
      include: {
        owner: { select: { fullName: true } },
        createdBy: { select: { fullName: true } },
        updatedBy: { select: { fullName: true } },
        subVenues: {
          where: { deletedAt: null },
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
          include: { inspectedBy: { select: { fullName: true } } },
        },
        observations: {
          where: { deletedAt: null },
          orderBy: { createdAt: "asc" },
          include: { author: { select: { fullName: true } } },
        },
      },
    }),
    prisma.hotel.findMany({
      where: {
        deletedAt: null,
        OR: [{ surveyId }, { venueLinks: { some: { surveyId } } }],
      },
      orderBy: [{ distanceToVenueKm: "asc" }, { name: "asc" }],
    }),
    prisma.attachment.findMany({
      where: {
        deletedAt: null,
        OR: [
          { entityType: "SURVEY", entityId: surveyId },
          { surveyId, entityType: { not: "HOTEL" } },
        ],
      },
      orderBy: { createdAt: "desc" },
      include: { uploadedBy: { select: { fullName: true } } },
    }),
  ]);

  if (!survey) return null;

  // Confidentiality-filter observations
  const advantages: ReportHighlightItem[] = [];
  const disadvantages: ReportHighlightItem[] = [];
  const risksAndOpportunities: Array<ReportHighlightItem & { type: string }> = [];

  for (const obs of survey.observations) {
    const ok = await canAccessConfidentialRecord({
      actor,
      entityType: "OBSERVATION",
      entityId: obs.id,
      confidentiality: obs.confidentiality,
      ownerOrCreatorIds: [obs.authorId],
    });
    if (!ok) continue;

    if (obs.type === "ADVANTAGE") {
      advantages.push({ source: "Venue Observation", title: obs.title, detail: obs.content });
    } else if (obs.type === "DISADVANTAGE") {
      disadvantages.push({ source: "Venue Observation", title: obs.title, detail: obs.content });
    } else {
      risksAndOpportunities.push({
        type: obs.type,
        source: "Venue Observation",
        title: obs.title,
        detail: obs.content,
      });
    }
  }

  // Confidentiality-filter venue attachments
  const venuePhotos: ReportAttachmentItem[] = [];
  const venueDocuments: ReportAttachmentItem[] = [];
  const seenAttachmentIds = new Set<string>();

  for (const att of rawVenueAttachments) {
    if (seenAttachmentIds.has(att.id)) continue;
    seenAttachmentIds.add(att.id);
    const ok = await canAccessConfidentialRecord({
      actor,
      entityType: "ATTACHMENT",
      entityId: att.id,
      confidentiality: att.confidentiality,
      ownerOrCreatorIds: [att.uploadedById],
    });
    if (!ok) continue;

    const isImage = att.mimeType.startsWith("image/");
    const item: ReportAttachmentItem = {
      id: att.id,
      fileName: att.fileName,
      mimeType: att.mimeType,
      sizeBytes: att.sizeBytes,
      isImage,
      uploadedByName: att.uploadedBy.fullName,
      createdAt: att.createdAt.toISOString(),
      inlineUrl: `/api/attachments/${att.id}/download?inline=1`,
      downloadUrl: `/api/attachments/${att.id}/download`,
      entityLabel: survey.title,
    };
    if (isImage) venuePhotos.push(item);
    else venueDocuments.push(item);
  }

  // Confidentiality-filter linked hotels
  const visibleHotels = [];
  for (const h of linkedHotels) {
    const ok = await canAccessConfidentialRecord({
      actor,
      entityType: "HOTEL",
      entityId: h.id,
      confidentiality: h.confidentiality,
      ownerOrCreatorIds: [h.createdById],
    });
    if (ok) visibleHotels.push(h);
  }

  // Load hotel attachments in bulk
  const hotelAttachmentsMap = new Map<
    string,
    { photos: ReportAttachmentItem[]; documents: ReportAttachmentItem[] }
  >();
  if (visibleHotels.length > 0) {
    const rawHotelAtts = await prisma.attachment.findMany({
      where: {
        deletedAt: null,
        entityType: "HOTEL",
        entityId: { in: visibleHotels.map((h) => h.id) },
      },
      orderBy: { createdAt: "desc" },
      include: { uploadedBy: { select: { fullName: true } } },
    });

    const hotelNameById = new Map(visibleHotels.map((h) => [h.id, h.name]));
    for (const att of rawHotelAtts) {
      const ok = await canAccessConfidentialRecord({
        actor,
        entityType: "ATTACHMENT",
        entityId: att.id,
        confidentiality: att.confidentiality,
        ownerOrCreatorIds: [att.uploadedById],
      });
      if (!ok) continue;

      const bucket = hotelAttachmentsMap.get(att.entityId) ?? { photos: [], documents: [] };
      const isImage = att.mimeType.startsWith("image/");
      const item: ReportAttachmentItem = {
        id: att.id,
        fileName: att.fileName,
        mimeType: att.mimeType,
        sizeBytes: att.sizeBytes,
        isImage,
        uploadedByName: att.uploadedBy.fullName,
        createdAt: att.createdAt.toISOString(),
        inlineUrl: `/api/attachments/${att.id}/download?inline=1`,
        downloadUrl: `/api/attachments/${att.id}/download`,
        entityLabel: hotelNameById.get(att.entityId) ?? "Hotel",
      };
      if (isImage) bucket.photos.push(item);
      else bucket.documents.push(item);
      hotelAttachmentsMap.set(att.entityId, bucket);
    }
  }

  // Compute sub-venue totals and deep-dive sections
  const subVenueById = new Map(survey.subVenues.map((sv) => [sv.id, sv]));
  const combinedRaw = computeCombinedSubVenuesSummary(
    survey.subVenues.map((sv) => ({
      id: sv.id,
      name: sv.name,
      subVenueType: sv.subVenueType,
      isSelectedForEvent: sv.isSelectedForEvent,
      responses: (sv.responses as SubVenueResponsesMap | null) ?? {},
    }))
  );

  const subVenues: ReportSubVenueItem[] = combinedRaw.perSubVenue.map((sv) => {
    const dbRow = subVenueById.get(sv.id);
    const advText = cleanStr(sv.responses.keyAdvantages?.value);
    const disText = cleanStr(sv.responses.keyDisadvantages?.value);

    for (const pt of splitPoints(advText)) {
      advantages.push({ source: sv.name, title: pt });
    }
    for (const pt of splitPoints(disText)) {
      disadvantages.push({ source: sv.name, title: pt });
    }

    return {
      id: sv.id,
      name: sv.name,
      subVenueType: sv.subVenueType,
      subVenueTypeLabel: SUB_VENUE_TYPE_LABELS[sv.subVenueType],
      isSelectedForEvent: sv.isSelectedForEvent,
      totals: sv.totals,
      advantages: advText,
      disadvantages: disText,
      inspectedByName: dbRow?.inspectedBy?.fullName ?? null,
      updatedAt: (dbRow?.updatedAt ?? survey.updatedAt).toISOString(),
      sections: extractSubVenueReportSections(sv.subVenueType, sv.responses),
    };
  });

  // Build hotel items with venue-specific distance resolution
  const hotels: ReportHotelItem[] = visibleHotels
    .map((h) => {
      const r = (h.inspectionResponses as HotelChecklistResponsesMap | null) ?? {};
      const summary = computeHotelChecklistSummary(r);
      const distanceToThisVenue = resolveHotelDistanceForVenue({
        surveyId: survey.id,
        surveyTitle: survey.title,
        responses: r,
        fallbackDistanceKm: h.distanceToVenueKm ? Number(h.distanceToVenueKm) : null,
        fallbackTravelMinutes: h.travelTimeMinutes,
      });

      // Override summary distance/travel with this venue's resolved numbers
      const venueScopedSummary: HotelChecklistSummary = {
        ...summary,
        distanceKm: distanceToThisVenue.distanceKmNum,
        travelTimeMinutes: distanceToThisVenue.travelTimeMin,
      };

      const atts = hotelAttachmentsMap.get(h.id) ?? { photos: [], documents: [] };
      const details: ReportHotelExtraDetails = {
        visitDateTime: cleanStr(r.visitDateTime?.value),
        teamResponsiveness: cleanStr(r.teamResponsiveness?.value),
        decisionMakerStatus: cleanStr(r.decisionMakerStatus?.value),
        nearbyHotels: cleanStr(r.nearbyHotels?.value),
        checkInTime: cleanStr(r.checkInTime?.value),
        checkOutTime: cleanStr(r.checkOutTime?.value),
        singleRoomsAvailable: cleanStr(r.singleRoomsAvailable?.value),
        doubleRoomsAvailable: cleanStr(r.doubleRoomsAvailable?.value),
        familyRoomsAvailable: cleanStr(r.familyRoomsAvailable?.value),
        suitesAvailable: cleanStr(r.suitesAvailable?.value),
        maxGuestsPerRoom: cleanStr(r.maxGuestsPerRoom?.value),
        extraBedsAvailable: cleanStr(r.extraBedsAvailable?.value),
        extraBedChargeInr: cleanStr(r.extraBedChargeInr?.value),
        connectingRoomsAvailable: cleanStr(r.connectingRoomsAvailable?.value),
        connectingRoomPairsCount: cleanStr(r.connectingRoomPairsCount?.value),
        roomConcerns: cleanStr(r.roomConcerns?.value),
        restaurantAvailable: cleanStr(r.restaurantAvailable?.value),
        meetingRoomsLobby: cleanStr(r.meetingRoomsLobby?.value),
        swimmingPoolAvailable: cleanStr(r.swimmingPoolAvailable?.value),
        flatRoomBlock7Nights: cleanStr(r.flatRoomBlock7Nights?.value),
        complimentaryRatio1to20: cleanStr(r.complimentaryRatio1to20?.value),
        commission10PercentOffer: cleanStr(r.commission10PercentOffer?.value),
        meetingPlannerPoints: cleanStr(r.meetingPlannerPoints?.value),
        advanceOnlineBooking8to12Months: cleanStr(r.advanceOnlineBooking8to12Months?.value),
        dateWindowPreferences: [
          cleanStr(r.dateWindowOption1?.value) ? `1st: ${cleanStr(r.dateWindowOption1?.value)}` : "",
          cleanStr(r.dateWindowOption2?.value) ? `2nd: ${cleanStr(r.dateWindowOption2?.value)}` : "",
          cleanStr(r.dateWindowOption3?.value) ? `3rd: ${cleanStr(r.dateWindowOption3?.value)}` : "",
          cleanStr(r.dateWindowOption4?.value) ? `4th: ${cleanStr(r.dateWindowOption4?.value)}` : "",
        ]
          .filter(Boolean)
          .join(" | "),
        paymentMethods: cleanStr(r.paymentMethods?.value),
        advanceBookingPeriod: cleanStr(r.advanceBookingPeriod?.value),
        minPaymentDays: cleanStr(r.minPaymentDays?.value),
        photographsTaken: cleanStr(r.photographsTaken?.value),
      };

      return {
        id: h.id,
        name: h.name,
        category: h.category,
        categoryLabel: formatHotelTypeLabel(h.category),
        area: h.area,
        address: h.address,
        status: h.status,
        statusLabel: h.status.replace(/_/g, " "),
        contactPerson: cleanStr(h.contactPerson) || summary.contactPersonName,
        contactPhone: cleanStr(h.contactPhone),
        contactEmail: cleanStr(h.contactEmail),
        notes: cleanStr(h.notes),
        mealPlan: h.mealPlan,
        distanceToThisVenue,
        summary: venueScopedSummary,
        details,
        sections: extractHotelReportSections(r, distanceToThisVenue),
        photos: atts.photos,
        documents: atts.documents,
      };
    })
    .sort((a, b) => {
      const da = a.distanceToThisVenue.distanceKmNum ?? Number.POSITIVE_INFINITY;
      const db = b.distanceToThisVenue.distanceKmNum ?? Number.POSITIVE_INFINITY;
      if (da !== db) return da - db;
      return a.name.localeCompare(b.name);
    });

  // Aggregate hotel stats (excluding REJECTED from room totals)
  const activeHotels = hotels.filter((h) => h.status !== "REJECTED");
  const offeredRates = activeHotels
    .map((h) => h.summary.doubleOfferedInr)
    .filter((n) => n > 0);

  const hotelTotals = {
    totalHotels: hotels.length,
    activeHotels: activeHotels.length,
    totalBlockableRooms: activeHotels.reduce((sum, h) => sum + h.summary.totalBlockableRooms, 0),
    totalSingleBlockable: activeHotels.reduce((sum, h) => sum + h.summary.singleBlockable, 0),
    totalDoubleBlockable: activeHotels.reduce((sum, h) => sum + h.summary.doubleBlockable, 0),
    totalFamilyBlockable: activeHotels.reduce((sum, h) => sum + h.summary.familyBlockable, 0),
    totalSuiteBlockable: activeHotels.reduce((sum, h) => sum + h.summary.suiteBlockable, 0),
    avgDoubleOfferedInr:
      offeredRates.length > 0
        ? Math.round(offeredRates.reduce((a, b) => a + b, 0) / offeredRates.length)
        : null,
    minDoubleOfferedInr: offeredRates.length > 0 ? Math.min(...offeredRates) : null,
    maxDoubleOfferedInr: offeredRates.length > 0 ? Math.max(...offeredRates) : null,
  };

  const visitDetails = (survey.inspectionDetails as VenueGeneralDetails | null) ?? {};

  return {
    generatedAtIso: new Date().toISOString(),
    preparedBy: `${actor.fullName} (${actor.loginId})`,
    venue: {
      id: survey.id,
      referenceNo: survey.referenceNo,
      title: survey.title,
      locationName: survey.locationName,
      address: survey.address,
      city: survey.city,
      state: survey.state,
      country: survey.country,
      venueType: survey.venueType,
      distanceFromAirportKm: survey.distanceFromAirportKm
        ? survey.distanceFromAirportKm.toString()
        : null,
      surveyDate: survey.surveyDate.toISOString(),
      status: survey.status,
      description: survey.description,
      overallEvaluation: survey.overallEvaluation,
      ownerName: survey.owner.fullName,
      createdByName: survey.createdBy.fullName,
      updatedByName: survey.updatedBy?.fullName ?? null,
      updatedAt: survey.updatedAt.toISOString(),
      availableDatesLabel: formatVenueAvailableDates(visitDetails),
      visitDetails,
    },
    combined: {
      selectedCount: combinedRaw.selectedCount,
      totalCount: combinedRaw.totalCount,
      selectedNames: combinedRaw.selectedNames,
      totalSeatingCapacity: combinedRaw.totalSeatingCapacity,
      planningCapacity80: Math.floor(combinedRaw.totalSeatingCapacity * 0.8),
      totalUsableAreaSqFt: combinedRaw.totalUsableAreaSqFt,
      totalTentAreaSqFt: combinedRaw.totalTentAreaSqFt,
      totalParkingCars: combinedRaw.totalParkingCars,
      totalAdditionalChairs: combinedRaw.totalAdditionalChairs,
      totalMensToilets: combinedRaw.totalMensToilets,
      totalWomensToilets: combinedRaw.totalWomensToilets,
      totalGreenRooms: combinedRaw.totalGreenRooms,
      totalQuotedRentalInr: combinedRaw.totalQuotedRentalInr,
      totalAddonCostsInr: combinedRaw.totalAddonCostsInr,
      totalTaxesAndFeesInr: combinedRaw.totalTaxesAndFeesInr,
      totalAdditionalCostInr: combinedRaw.totalAdditionalCostInr,
      grandTotalInr: combinedRaw.grandTotalInr,
    },
    subVenues,
    advantages,
    disadvantages,
    risksAndOpportunities,
    hotels,
    hotelTotals,
    venuePhotos,
    venueDocuments,
  };
}
