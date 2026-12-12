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
  createActivitySchema,
  updateActivityStatusSchema,
} from "@/modules/activities/schemas";
import {
  createEventActivity,
  updateEventActivityStatus,
} from "@/modules/activities/service";

async function getMeta() {
  const hdrs = await headers();
  const forwarded = hdrs.get("x-forwarded-for");
  return {
    ipAddress: forwarded ? forwarded.split(",")[0]?.trim() : hdrs.get("x-real-ip"),
    userAgent: hdrs.get("user-agent"),
  };
}

export async function createActivityAction(
  raw: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireSession();
    const parsed = createActivitySchema.parse(raw);
    const created = await createEventActivity(actor, parsed, await getMeta());
    revalidatePath("/activities");
    revalidatePath("/");
    return actionSuccess({ id: created.id });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function updateActivityStatusAction(
  raw: unknown
): Promise<ActionResult<{ updated: true }>> {
  try {
    const actor = await requireSession();
    const parsed = updateActivityStatusSchema.parse(raw);
    await updateEventActivityStatus(actor, parsed, await getMeta());
    revalidatePath("/activities");
    revalidatePath("/");
    return actionSuccess({ updated: true });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}
