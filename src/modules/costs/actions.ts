"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSession } from "@/lib/auth/session";
import {
  ActionResult,
  actionSuccess,
  mapErrorToActionResult,
} from "@/lib/actions/result";
import {
  approveOrRejectVersionSchema,
  createCostCategorySchema,
  createCostEstimateSchema,
  updateVersionRatesSchema,
  upsertCostLineItemSchema,
} from "@/modules/costs/schemas";
import {
  createCostCategory,
  createCostEstimate,
  createCostVersionRevision,
  deleteCostLineItem,
  reviewCostVersion,
  submitCostVersion,
  updateCostVersionRates,
  upsertCostLineItem,
} from "@/modules/costs/service";

async function getMeta() {
  const hdrs = await headers();
  const forwarded = hdrs.get("x-forwarded-for");
  return {
    ipAddress: forwarded ? forwarded.split(",")[0]?.trim() : hdrs.get("x-real-ip"),
    userAgent: hdrs.get("user-agent"),
  };
}

export async function createCostCategoryAction(
  raw: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireSession();
    const parsed = createCostCategorySchema.parse(raw);
    const cat = await createCostCategory(actor, parsed, await getMeta());
    revalidatePath("/costs");
    return actionSuccess({ id: cat.id });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function createCostEstimateAction(
  raw: unknown
): Promise<ActionResult<{ estimateId: string; versionId: string }>> {
  try {
    const actor = await requireSession();
    const parsed = createCostEstimateSchema.parse(raw);
    const created = await createCostEstimate(actor, parsed, await getMeta());
    revalidatePath("/costs");
    revalidatePath(`/surveys/${parsed.surveyId}`);
    return actionSuccess(created);
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function upsertCostLineItemAction(
  raw: unknown,
  surveyId?: string
): Promise<ActionResult<{ grandTotal: string }>> {
  try {
    const actor = await requireSession();
    const parsed = upsertCostLineItemSchema.parse(raw);
    const totals = await upsertCostLineItem(actor, parsed, await getMeta());
    revalidatePath("/costs");
    if (surveyId) revalidatePath(`/surveys/${surveyId}`);
    return actionSuccess({ grandTotal: totals.grandTotalAmount.toFixed(2) });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function deleteCostLineItemAction(
  versionId: string,
  lineItemId: string,
  surveyId?: string
): Promise<ActionResult<{ grandTotal: string }>> {
  try {
    const actor = await requireSession();
    const vId = z.string().uuid().parse(versionId);
    const lId = z.string().uuid().parse(lineItemId);
    const totals = await deleteCostLineItem(actor, vId, lId, await getMeta());
    revalidatePath("/costs");
    if (surveyId) revalidatePath(`/surveys/${surveyId}`);
    return actionSuccess({ grandTotal: totals.grandTotalAmount.toFixed(2) });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function updateCostVersionRatesAction(
  raw: unknown,
  surveyId?: string
): Promise<ActionResult<{ grandTotal: string }>> {
  try {
    const actor = await requireSession();
    const parsed = updateVersionRatesSchema.parse(raw);
    const totals = await updateCostVersionRates(actor, parsed, await getMeta());
    revalidatePath("/costs");
    if (surveyId) revalidatePath(`/surveys/${surveyId}`);
    return actionSuccess({ grandTotal: totals.grandTotalAmount.toFixed(2) });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function createCostVersionRevisionAction(
  sourceVersionId: string,
  surveyId?: string
): Promise<ActionResult<{ id: string; versionNumber: number }>> {
  try {
    const actor = await requireSession();
    const id = z.string().uuid().parse(sourceVersionId);
    const created = await createCostVersionRevision(actor, id, await getMeta());
    revalidatePath("/costs");
    if (surveyId) revalidatePath(`/surveys/${surveyId}`);
    return actionSuccess({ id: created.id, versionNumber: created.versionNumber });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function submitCostVersionAction(
  versionId: string,
  surveyId?: string
): Promise<ActionResult<{ submitted: true }>> {
  try {
    const actor = await requireSession();
    const id = z.string().uuid().parse(versionId);
    await submitCostVersion(actor, id, await getMeta());
    revalidatePath("/costs");
    if (surveyId) revalidatePath(`/surveys/${surveyId}`);
    return actionSuccess({ submitted: true });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function reviewCostVersionAction(
  raw: unknown,
  surveyId?: string
): Promise<ActionResult<{ reviewed: true }>> {
  try {
    const actor = await requireSession();
    const parsed = approveOrRejectVersionSchema.parse(raw);
    await reviewCostVersion(
      actor,
      parsed.versionId,
      parsed.decision,
      parsed.reason,
      await getMeta()
    );
    revalidatePath("/costs");
    if (surveyId) revalidatePath(`/surveys/${surveyId}`);
    return actionSuccess({ reviewed: true });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}
