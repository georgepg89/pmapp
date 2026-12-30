import { NextRequest, NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { recordActivityLog } from "@/lib/audit/logger";
import { getVenueHotelsReportData } from "@/modules/reports/venue-hotels-data";
import {
  renderVenueHotelsReportDocx,
  renderVenueHotelsReportPdf,
  renderVenueHotelsReportXlsx,
} from "@/lib/exports/venue-hotels-exporter";

export const runtime = "nodejs";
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
  if (format !== "pdf" && format !== "xlsx" && format !== "docx") {
    return NextResponse.json(
      {
        ok: false,
        error: { code: "INVALID_FORMAT", message: "Format must be pdf, docx, or xlsx." },
      },
      { status: 400 }
    );
  }

  let reportData;
  try {
    reportData = await getVenueHotelsReportData(actor, id);
  } catch {
    return NextResponse.json(
      { ok: false, error: { code: "NOT_FOUND", message: "Venue not found." } },
      { status: 404 }
    );
  }

  if (!reportData) {
    return NextResponse.json(
      { ok: false, error: { code: "NOT_FOUND", message: "Venue not found." } },
      { status: 404 }
    );
  }

  await recordActivityLog({
    userId: actor.userId,
    action: "VENUE_HOTELS_REPORT_EXPORTED",
    entityType: "Survey",
    entityId: reportData.venue.id,
    metadata: {
      format,
      referenceNo: reportData.venue.referenceNo,
      hotelCount: reportData.hotels.length,
    },
  });

  const safeRef = reportData.venue.referenceNo.replace(/[^A-Za-z0-9_-]/g, "_");
  const safeTitle = reportData.venue.title
    .replace(/[^A-Za-z0-9\s_-]/g, "")
    .trim()
    .replace(/\s+/g, "_")
    .slice(0, 40);
  const baseName = safeTitle ? `${safeRef}_${safeTitle}_Report` : `${safeRef}_Venue_And_Hotels_Report`;

  if (format === "xlsx") {
    const buf = await renderVenueHotelsReportXlsx(reportData);
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${baseName}.xlsx"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  }

  if (format === "docx") {
    const buf = await renderVenueHotelsReportDocx(reportData);
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="${baseName}.docx"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  }

  const buf = await renderVenueHotelsReportPdf(reportData);
  return new NextResponse(new Uint8Array(buf), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${baseName}.pdf"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
