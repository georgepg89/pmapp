import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/authz/permissions";
import {
  listAuthorizedCostEstimates,
  listCostCategories,
} from "@/modules/costs/service";
import { listSurveys } from "@/modules/surveys/service";
import { CostsWorkspaceClient } from "./costs-client";

export default async function CostsPage() {
  const actor = await requireSession();
  if (!hasPermission(actor, "cost:view")) {
    redirect("/");
  }

  const [estimates, categories, surveys] = await Promise.all([
    listAuthorizedCostEstimates(actor),
    listCostCategories(actor),
    listSurveys(actor),
  ]);

  return (
    <CostsWorkspaceClient
      permissions={Array.from(actor.permissions)}
      categories={categories.map((c) => ({ id: c.id, name: c.name, code: c.code }))}
      surveys={surveys.map((s) => ({
        id: s.id,
        referenceNo: s.referenceNo,
        title: s.title,
      }))}
      estimates={estimates.map((e) => ({
        id: e.id,
        surveyId: e.surveyId,
        surveyRef: e.survey.referenceNo,
        surveyTitle: e.survey.title,
        title: e.title,
        currency: e.currency,
        confidentiality: e.confidentiality,
        versions: e.versions.map((v) => ({
          id: v.id,
          versionNumber: v.versionNumber,
          status: v.status,
          contingencyPercent: v.contingencyPercent.toFixed(2),
          taxPercent: v.taxPercent.toFixed(2),
          additionalCharges: v.additionalCharges.toFixed(2),
          subtotalAmount: v.subtotalAmount.toFixed(2),
          contingencyAmount: v.contingencyAmount.toFixed(2),
          taxAmount: v.taxAmount.toFixed(2),
          grandTotalAmount: v.grandTotalAmount.toFixed(2),
          lineItems: v.lineItems.map((li) => ({
            id: li.id,
            categoryName: li.category.name,
            description: li.description,
            quantity: li.quantity.toFixed(2),
            unit: li.unit,
            unitPrice: li.unitPrice.toFixed(2),
            lineTotal: li.lineTotal.toFixed(2),
            vendorName: li.vendorName,
            costStatus: li.costStatus,
          })),
        })),
      }))}
    />
  );
}
