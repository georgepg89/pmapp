import { NextRequest, NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { canAccessConfidentialRecord } from "@/lib/authz/permissions";
import { prisma } from "@/lib/db/prisma";
import { recordActivityLog } from "@/lib/audit/logger";
import { assertCanAccessSurvey } from "@/modules/surveys/service";
import {
  computeCombinedSubVenuesSummary,
  type SubVenueResponsesMap,
  type VenueGeneralDetails,
} from "@/modules/surveys/sub-venue-spec";
import {
  computeHotelChecklistSummary,
  type HotelChecklistResponsesMap,
} from "@/modules/hotels/hotel-checklist-spec";
import {
  renderVenueHotelsReportPdf,
  renderVenueHotelsReportXlsx,
  type VenueHotelsReportData,
} from "@/lib/exports/venue-hotels-exporter";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const actor = await getCurrentActor();
  if (!actor) {
    return NextResponse.json(
      { ok: false, error: { code: "UNAUTHENTICATED", message: "Authentication required." } },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  const format = (req.nextUrl.searchParams.get("format") ?? "pdf").toLowerCase();
  if (format !== "pdf" && format !== "xlsx") {
    return NextResponse.json(
      { ok: false, error: { code: "INVALID_FORMAT", message: "Format must be pdf or xlsx." } },
      { status: 400 }
    );
  }

  try {
    await assertCanAccessSurvey(actor, id, "view");
  } catch {
    return NextResponse.json(
      { ok: false, error: { code: "NOT_FOUND", message: "Venue not found." } },
      { status: 404 }
    );
  }

  const [survey, linkedHotels] = await Promise.all([
    prisma.survey.findFirst({
      where: { id, deletedAt: null },
      include: {
        subVenues: {
          where: { deletedAt: null },
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        },
      },
    }),
    prisma.hotel.findMany({
      where: {
        deletedAt: null,
        OR: [
          { surveyId: id },
          { venueLinks: { some: { surveyId: id } } },
        ],
      },
      orderBy: [{ distanceToVenueKm: "asc" }, { name: "asc" }],
    }),
  ]);

  if (!survey) {
    return NextResponse.json(
      { ok: false, error: { code: "NOT_FOUND", message: "Venue not found." } },
      { status: 404 }
    );
  }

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

  const combined = computeCombinedSubVenuesSummary(
    survey.subVenues.map((sv) => ({
      id: sv.id,
      name: sv.name,
      subVenueType: sv.subVenueType,
      isSelectedForEvent: sv.isSelectedForEvent,
      responses: (sv.responses as SubVenueResponsesMap | null) ?? {},
    }))
  );

  const reportData: VenueHotelsReportData = {
    generatedAtIso: new Date().toISOString(),
    preparedBy: `${actor.fullName} (${actor.loginId})`,
    venue: {
      referenceNo: survey.referenceNo,
      title: survey.title,
      locationName: survey.locationName,
      address: survey.address,
      city: survey.city,
      status: survey.status,
      visitDetails: (survey.inspectionDetails as VenueGeneralDetails | null) ?? {},
    },
    combined,
    subVenues: combined.perSubVenue.map((sv) => ({
      name: sv.name,
      subVenueType: sv.subVenueType,
      isSelectedForEvent: sv.isSelectedForEvent,
      totals: sv.totals,
      advantages: String(sv.responses.keyAdvantages?.value ?? ""),
      disadvantages: String(sv.responses.keyDisadvantages?.value ?? ""),
    })),
    hotels: visibleHotels.map((h) => ({
      name: h.name,
      category: h.category,
      address: h.address,
      status: h.status,
      summary: computeHotelChecklistSummary(
        (h.inspectionResponses as HotelChecklistResponsesMap | null) ?? {}
      ),
    })),
  };

  await recordActivityLog({
    userId: actor.userId,
    action: "VENUE_HOTELS_REPORT_EXPORTED",
    entityType: "Survey",
    entityId: survey.id,
    metadata: {
      format,
      referenceNo: survey.referenceNo,
      hotelCount: visibleHotels.length,
    },
  });

  const safeRef = survey.referenceNo.replace(/[^A-Za-z0-9_-]/g, "_");
  if (format === "xlsx") {
    const buf = await renderVenueHotelsReportXlsx(reportData);
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${safeRef}_Venue_And_Hotels_Report.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const buf = await renderVenueHotelsReportPdf(reportData);
  return new NextResponse(new Uint8Array(buf), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${safeRef}_Venue_And_Hotels_Report.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
