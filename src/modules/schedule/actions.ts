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
  addScheduleCommentSchema,
  completeScheduleEntrySchema,
  createScheduleEntrySchema,
  rescheduleScheduleEntrySchema,
  respondScheduleInviteSchema,
  updateScheduleEntrySchema,
} from "@/modules/schedule/schemas";
import {
  addScheduleComment,
  completeScheduleEntry,
  createScheduleEntry,
  deleteScheduleEntry,
  reopenScheduleEntry,
  rescheduleScheduleEntry,
  respondToScheduleInvite,
  updateScheduleEntry,
} from "@/modules/schedule/service";

async function getMeta() {
  const hdrs = await headers();
  const forwarded = hdrs.get("x-forwarded-for");
  return {
    ipAddress: forwarded ? forwarded.split(",")[0]?.trim() : hdrs.get("x-real-ip"),
    userAgent: hdrs.get("user-agent"),
  };
}

export async function createScheduleEntryAction(
  raw: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireSession();
    const parsed = createScheduleEntrySchema.parse(raw);
    const created = await createScheduleEntry(actor, parsed, await getMeta());
    revalidatePath("/schedule");
    revalidatePath("/notifications");
    revalidatePath("/activity");
    revalidatePath("/");
    return actionSuccess({ id: created.id });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function updateScheduleEntryAction(
  raw: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireSession();
    const parsed = updateScheduleEntrySchema.parse(raw);
    const updated = await updateScheduleEntry(actor, parsed, await getMeta());
    revalidatePath("/schedule");
    revalidatePath("/notifications");
    revalidatePath("/activity");
    revalidatePath("/");
    return actionSuccess({ id: updated.id });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function respondScheduleInviteAction(
  raw: unknown
): Promise<ActionResult<{ updated: true }>> {
  try {
    const actor = await requireSession();
    const parsed = respondScheduleInviteSchema.parse(raw);
    await respondToScheduleInvite(actor, parsed, await getMeta());
    revalidatePath("/schedule");
    revalidatePath("/notifications");
    revalidatePath("/activity");
    return actionSuccess({ updated: true });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function addScheduleCommentAction(
  raw: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireSession();
    const parsed = addScheduleCommentSchema.parse(raw);
    const created = await addScheduleComment(actor, parsed, await getMeta());
    revalidatePath("/schedule");
    revalidatePath("/notifications");
    revalidatePath("/activity");
    return actionSuccess({ id: created.id });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function completeScheduleEntryAction(
  raw: unknown
): Promise<ActionResult<{ completed: true }>> {
  try {
    const actor = await requireSession();
    const parsed = completeScheduleEntrySchema.parse(raw);
    await completeScheduleEntry(actor, parsed, await getMeta());
    revalidatePath("/schedule");
    revalidatePath("/notifications");
    revalidatePath("/activity");
    return actionSuccess({ completed: true });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function rescheduleScheduleEntryAction(
  raw: unknown
): Promise<ActionResult<{ rescheduled: true }>> {
  try {
    const actor = await requireSession();
    const parsed = rescheduleScheduleEntrySchema.parse(raw);
    await rescheduleScheduleEntry(actor, parsed, await getMeta());
    revalidatePath("/schedule");
    revalidatePath("/notifications");
    revalidatePath("/activity");
    revalidatePath("/");
    return actionSuccess({ rescheduled: true });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function reopenScheduleEntryAction(
  scheduleId: string
): Promise<ActionResult<{ reopened: true }>> {
  try {
    const actor = await requireSession();
    const id = z.string().uuid().parse(scheduleId);
    await reopenScheduleEntry(actor, id, await getMeta());
    revalidatePath("/schedule");
    revalidatePath("/activity");
    return actionSuccess({ reopened: true });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function deleteScheduleEntryAction(
  scheduleId: string
): Promise<ActionResult<{ deleted: true }>> {
  try {
    const actor = await requireSession();
    const id = z.string().uuid().parse(scheduleId);
    await deleteScheduleEntry(actor, id, await getMeta());
    revalidatePath("/schedule");
    revalidatePath("/notifications");
    revalidatePath("/activity");
    return actionSuccess({ deleted: true });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}
