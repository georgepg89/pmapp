"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSession } from "@/lib/auth/session";
import {
  ActionResult,
  actionSuccess,
  mapErrorToActionResult,
} from "@/lib/actions/result";
import {
  markAllNotificationsRead,
  markNotificationRead,
  updateNotificationPreference,
} from "@/modules/notifications/service";

const preferenceSchema = z.object({
  inAppEnabled: z.boolean(),
  emailEnabled: z.boolean(),
  dueSoonDaysBefore: z.coerce.number().int().min(1).max(30),
  staleTaskDays: z.coerce.number().int().min(1).max(60),
  digestEnabled: z.boolean(),
});

export async function markNotificationReadAction(
  id: string
): Promise<ActionResult<{ read: true }>> {
  try {
    const actor = await requireSession();
    await markNotificationRead(actor, z.string().uuid().parse(id));
    revalidatePath("/notifications");
    revalidatePath("/");
    return actionSuccess({ read: true });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function markAllNotificationsReadAction(): Promise<
  ActionResult<{ readAll: true }>
> {
  try {
    const actor = await requireSession();
    await markAllNotificationsRead(actor);
    revalidatePath("/notifications");
    revalidatePath("/");
    return actionSuccess({ readAll: true });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function updateNotificationPreferenceAction(
  raw: unknown
): Promise<ActionResult<{ updated: true }>> {
  try {
    const actor = await requireSession();
    const parsed = preferenceSchema.parse(raw);
    await updateNotificationPreference(actor, parsed);
    revalidatePath("/notifications");
    return actionSuccess({ updated: true });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}
