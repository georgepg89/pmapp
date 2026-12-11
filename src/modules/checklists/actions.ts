"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth/session";
import {
  ActionResult,
  actionSuccess,
  mapErrorToActionResult,
} from "@/lib/actions/result";
import {
  applyChecklistTemplateSchema,
  createChecklistTemplateSchema,
  saveChecklistResponseSchema,
} from "@/modules/checklists/schemas";
import {
  applyTemplateToSurvey,
  createChecklistTemplate,
  saveChecklistResponse,
} from "@/modules/checklists/service";

async function getMeta() {
  const hdrs = await headers();
  const forwarded = hdrs.get("x-forwarded-for");
  return {
    ipAddress: forwarded ? forwarded.split(",")[0]?.trim() : hdrs.get("x-real-ip"),
    userAgent: hdrs.get("user-agent"),
  };
}

export async function createChecklistTemplateAction(
  raw: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireSession();
    const parsed = createChecklistTemplateSchema.parse(raw);
    const created = await createChecklistTemplate(actor, parsed, await getMeta());
    revalidatePath("/admin/checklists");
    return actionSuccess({ id: created.id });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function applyChecklistTemplateAction(
  raw: unknown
): Promise<ActionResult<{ addedCount: number }>> {
  try {
    const actor = await requireSession();
    const parsed = applyChecklistTemplateSchema.parse(raw);
    const res = await applyTemplateToSurvey(
      actor,
      parsed.surveyId,
      parsed.templateId,
      await getMeta()
    );
    revalidatePath(`/surveys/${parsed.surveyId}`);
    return actionSuccess(res);
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function saveChecklistResponseAction(
  raw: unknown,
  surveyId: string
): Promise<ActionResult<{ saved: true }>> {
  try {
    const actor = await requireSession();
    const parsed = saveChecklistResponseSchema.parse(raw);
    await saveChecklistResponse(actor, parsed, await getMeta());
    revalidatePath(`/surveys/${surveyId}`);
    return actionSuccess({ saved: true });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}
