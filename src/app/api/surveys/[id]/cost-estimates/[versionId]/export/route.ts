import { NextRequest, NextResponse } from "next/server";
import { AuthenticationError, requireSession } from "@/lib/auth/session";
import { AuthorizationError } from "@/lib/authz/permissions";
import { recordActivityLog } from "@/lib/audit/logger";
import { getAuthorizedCostVersion } from "@/modules/costs/service";
import {
  renderCostBreakdownPdf,
  renderCostBreakdownXlsx,
} from "@/lib/exports/cost-exporter";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string; versionId: string }> }
) {
  try {
    const actor = await requireSession();
    const { id: surveyId, versionId } = await context.params;
    const format = req.nextUrl.searchParams.get("format") === "pdf" ? "pdf" : "xlsx";

    const version = await getAuthorizedCostVersion(actor, versionId, "export");
    if (version.estimate.surveyId !== surveyId) {
      throw new AuthorizationError("Cost estimate version not found.", "NOT_FOUND");
    }

    const payload = {
      surveyReferenceNo: version.estimate.survey.referenceNo,
      surveyTitle: version.estimate.survey.title,
      estimateTitle: version.estimate.title,
      versionNumber: version.versionNumber,
      status: version.status,
      currency: version.estimate.currency,
      preparedBy: actor.fullName,
      subtotal: version.subtotalAmount.toFixed(2),
      contingencyPercent: version.contingencyPercent.toFixed(2),
      contingencyAmount: version.contingencyAmount.toFixed(2),
      taxPercent: version.taxPercent.toFixed(2),
      taxAmount: version.taxAmount.toFixed(2),
      additionalCharges: version.additionalCharges.toFixed(2),
      grandTotal: version.grandTotalAmount.toFixed(2),
      lineItems: version.lineItems.map((li) => ({
        categoryName: li.category.name,
        description: li.description,
        quantity: li.quantity.toFixed(2),
        unit: li.unit,
        unitPrice: li.unitPrice.toFixed(2),
        lineTotal: li.lineTotal.toFixed(2),
        costStatus: li.costStatus,
        vendorName: li.vendorName,
      })),
    };

    const buffer =
      format === "pdf"
        ? await renderCostBreakdownPdf(payload)
        : await renderCostBreakdownXlsx(payload);

    await recordActivityLog({
      userId: actor.userId,
      action: "COST_ESTIMATE_EXPORTED",
      entityType: "CostEstimateVersion",
      entityId: version.id,
      metadata: { format, surveyId },
    });

    const filename = `${payload.surveyReferenceNo}-cost-v${payload.versionNumber}.${format}`;
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          format === "pdf"
            ? "application/pdf"
            : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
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
    console.error("Cost export error:", err);
    return NextResponse.json(
      { ok: false, error: { code: "INTERNAL_ERROR", message: "Export failed." } },
      { status: 500 }
    );
  }
}
