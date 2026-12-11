import { NextRequest, NextResponse } from "next/server";
import { ExportFormat } from "@prisma/client";
import { AuthenticationError, requireSession } from "@/lib/auth/session";
import { AuthorizationError } from "@/lib/authz/permissions";
import { getAuthorizedWeeklyReportForExport } from "@/modules/reports/service";
import {
  renderWeeklyReportDocx,
  renderWeeklyReportPdf,
  renderWeeklyReportXlsx,
} from "@/lib/exports/weekly-report-exporter";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireSession();
    const { id } = await context.params;

    const rawFormat = (req.nextUrl.searchParams.get("format") ?? "pdf").toLowerCase();
    const format: ExportFormat =
      rawFormat === "xlsx" ? "XLSX" : rawFormat === "docx" ? "DOCX" : "PDF";

    const forwarded = req.headers.get("x-forwarded-for");
    const ipAddress = forwarded ? forwarded.split(",")[0]?.trim() : req.headers.get("x-real-ip");

    const payload = await getAuthorizedWeeklyReportForExport(actor, id, format, {
      ipAddress,
      userAgent: req.headers.get("user-agent"),
    });

    const buffer =
      format === "XLSX"
        ? await renderWeeklyReportXlsx(payload)
        : format === "DOCX"
          ? await renderWeeklyReportDocx(payload)
          : await renderWeeklyReportPdf(payload);

    const ext = format.toLowerCase();
    const contentType =
      format === "XLSX"
        ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        : format === "DOCX"
          ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          : "application/pdf";

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename="${payload.referenceNo}-weekly-report.${ext}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    if (err instanceof AuthenticationError) {
      return NextResponse.json(
        { ok: false, error: { code: "UNAUTHORIZED", message: err.message } },
        { status: 401 }
      );
    }
    if (err instanceof AuthorizationError) {
      return NextResponse.json(
        { ok: false, error: { code: err.code, message: err.message } },
        { status: err.code === "NOT_FOUND" ? 404 : 403 }
      );
    }
    console.error("Report export error:", err);
    return NextResponse.json(
      { ok: false, error: { code: "INTERNAL_ERROR", message: "Report export failed." } },
      { status: 500 }
    );
  }
}
