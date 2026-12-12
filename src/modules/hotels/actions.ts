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
  createHotelSchema,
  updateHotelStatusSchema,
} from "@/modules/hotels/schemas";
import { createHotel, updateHotelBooking } from "@/modules/hotels/service";

async function getMeta() {
  const hdrs = await headers();
  const forwarded = hdrs.get("x-forwarded-for");
  return {
    ipAddress: forwarded ? forwarded.split(",")[0]?.trim() : hdrs.get("x-real-ip"),
    userAgent: hdrs.get("user-agent"),
  };
}

export async function createHotelAction(
  raw: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireSession();
    const parsed = createHotelSchema.parse(raw);
    const created = await createHotel(actor, parsed, await getMeta());
    revalidatePath("/hotels");
    revalidatePath("/");
    return actionSuccess({ id: created.id });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function updateHotelBookingAction(
  raw: unknown
): Promise<ActionResult<{ updated: true }>> {
  try {
    const actor = await requireSession();
    const parsed = updateHotelStatusSchema.parse(raw);
    await updateHotelBooking(actor, parsed, await getMeta());
    revalidatePath("/hotels");
    revalidatePath("/");
    return actionSuccess({ updated: true });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}
