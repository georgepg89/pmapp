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
  assignSurveyMembersSchema,
  createObservationSchema,
  createResearchFindingSchema,
  createSubVenueSchema,
  createSurveySchema,
  grantConfidentialAccessSchema,
  saveSubVenueInspectionSchema,
  saveVenueInspectionDetailsSchema,
  toggleSubVenueSelectionSchema,
  updateSurveySchema,
} from "@/modules/surveys/schemas";
import {
  addResearchFinding,
  addSurveyObservation,
  assignSurveyMembers,
  createSubVenueInspection,
  createSurvey,
  deleteSubVenueInspection,
  deleteSurvey,
  grantConfidentialAccess,
  revokeConfidentialAccess,
  saveSubVenueInspection,
  saveVenueInspectionDetails,
  toggleSubVenueSelection,
  updateSurvey,
} from "@/modules/surveys/service";

async function getMeta() {
  const hdrs = await headers();
  const forwarded = hdrs.get("x-forwarded-for");
  return {
    ipAddress: forwarded ? forwarded.split(",")[0]?.trim() : hdrs.get("x-real-ip"),
    userAgent: hdrs.get("user-agent"),
  };
}

export async function createSurveyAction(
  raw: unknown
): Promise<ActionResult<{ id: string; referenceNo: string }>> {
  try {
    const actor = await requireSession();
    const parsed = createSurveySchema.parse(raw);
    const created = await createSurvey(actor, parsed, await getMeta());
    revalidatePath("/surveys");
    return actionSuccess(created);
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function updateSurveyAction(
  raw: unknown
): Promise<ActionResult<{ updated: true }>> {
  try {
    const actor = await requireSession();
    const parsed = updateSurveySchema.parse(raw);
    await updateSurvey(actor, parsed, await getMeta());
    revalidatePath("/surveys");
    revalidatePath(`/surveys/${parsed.surveyId}`);
    return actionSuccess({ updated: true });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function assignSurveyMembersAction(
  raw: unknown
): Promise<ActionResult<{ updated: true }>> {
  try {
    const actor = await requireSession();
    const parsed = assignSurveyMembersSchema.parse(raw);
    await assignSurveyMembers(actor, parsed.surveyId, parsed.userIds, await getMeta());
    revalidatePath(`/surveys/${parsed.surveyId}`);
    return actionSuccess({ updated: true });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function addObservationAction(
  raw: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireSession();
    const parsed = createObservationSchema.parse(raw);
    const obs = await addSurveyObservation(actor, parsed, await getMeta());
    revalidatePath(`/surveys/${parsed.surveyId}`);
    return actionSuccess({ id: obs.id });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function addResearchFindingAction(
  raw: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireSession();
    const parsed = createResearchFindingSchema.parse(raw);
    const finding = await addResearchFinding(actor, parsed, await getMeta());
    revalidatePath(`/surveys/${parsed.surveyId}`);
    return actionSuccess({ id: finding.id });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function grantConfidentialAccessAction(
  raw: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireSession();
    const parsed = grantConfidentialAccessSchema.parse(raw);
    const grant = await grantConfidentialAccess(actor, parsed, await getMeta());
    if (parsed.entityType === "SURVEY") {
      revalidatePath(`/surveys/${parsed.entityId}`);
    }
    return actionSuccess({ id: grant.id });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function revokeConfidentialAccessAction(
  grantId: string,
  surveyId?: string
): Promise<ActionResult<{ revoked: true }>> {
  try {
    const actor = await requireSession();
    const id = z.string().uuid().parse(grantId);
    await revokeConfidentialAccess(actor, id, await getMeta());
    if (surveyId) {
      revalidatePath(`/surveys/${surveyId}`);
    }
    return actionSuccess({ revoked: true });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function saveVenueInspectionDetailsAction(
  raw: unknown
): Promise<ActionResult<{ saved: true }>> {
  try {
    const actor = await requireSession();
    const parsed = saveVenueInspectionDetailsSchema.parse(raw);
    await saveVenueInspectionDetails(actor, parsed, await getMeta());
    revalidatePath(`/surveys/${parsed.surveyId}`);
    revalidatePath("/surveys");
    return actionSuccess({ saved: true });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function createSubVenueAction(
  raw: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireSession();
    const parsed = createSubVenueSchema.parse(raw);
    const created = await createSubVenueInspection(actor, parsed, await getMeta());
    revalidatePath(`/surveys/${parsed.surveyId}`);
    revalidatePath("/surveys");
    return actionSuccess({ id: created.id });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function saveSubVenueInspectionAction(
  raw: unknown
): Promise<ActionResult<{ id: string; totalEstimatedCostInr: number }>> {
  try {
    const actor = await requireSession();
    const parsed = saveSubVenueInspectionSchema.parse(raw);
    const saved = await saveSubVenueInspection(actor, parsed, await getMeta());
    revalidatePath(`/surveys/${saved.surveyId}`);
    revalidatePath("/surveys");
    return actionSuccess({
      id: saved.id,
      totalEstimatedCostInr: saved.totalEstimatedCostInr,
    });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function toggleSubVenueSelectionAction(
  raw: unknown
): Promise<ActionResult<{ toggled: true }>> {
  try {
    const actor = await requireSession();
    const parsed = toggleSubVenueSelectionSchema.parse(raw);
    const res = await toggleSubVenueSelection(actor, parsed, await getMeta());
    revalidatePath(`/surveys/${res.surveyId}`);
    revalidatePath("/surveys");
    return actionSuccess({ toggled: true });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function deleteSubVenueAction(
  subVenueId: string
): Promise<ActionResult<{ deleted: true }>> {
  try {
    const actor = await requireSession();
    const id = z.string().uuid().parse(subVenueId);
    const res = await deleteSubVenueInspection(actor, id, await getMeta());
    revalidatePath(`/surveys/${res.surveyId}`);
    revalidatePath("/surveys");
    return actionSuccess({ deleted: true });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function deleteSurveyAction(
  surveyId: string
): Promise<ActionResult<{ deleted: true }>> {
  try {
    const actor = await requireSession();
    const id = z.string().uuid().parse(surveyId);
    await deleteSurvey(actor, id, await getMeta());
    revalidatePath("/surveys");
    revalidatePath("/");
    revalidatePath("/timeline");
    revalidatePath("/costs");
    revalidatePath("/negotiations");
    return actionSuccess({ deleted: true });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}
