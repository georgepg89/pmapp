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
  createMilestoneSchema,
  updateMilestoneStatusSchema,
} from "@/modules/milestones/schemas";
import {
  createMilestone,
  updateMilestoneStatus,
} from "@/modules/milestones/service";

async function getMeta() {
  const hdrs = await headers();
  const forwarded = hdrs.get("x-forwarded-for");
  return {
    ipAddress: forwarded ? forwarded.split(",")[0]?.trim() : hdrs.get("x-real-ip"),
    userAgent: hdrs.get("user-agent"),
  };
}

export async function createMilestoneAction(
  raw: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireSession();
    const parsed = createMilestoneSchema.parse(raw);
    const created = await createMilestone(actor, parsed, await getMeta());
    revalidatePath("/timeline");
    revalidatePath(`/surveys/${parsed.surveyId}`);
    return actionSuccess({ id: created.id });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function updateMilestoneStatusAction(
  raw: unknown
): Promise<ActionResult<{ updated: true }>> {
  try {
    const actor = await requireSession();
    const parsed = updateMilestoneStatusSchema.parse(raw);
    await updateMilestoneStatus(
      actor,
      parsed.milestoneId,
      parsed.status,
      await getMeta()
    );
    revalidatePath("/timeline");
    return actionSuccess({ updated: true });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}
