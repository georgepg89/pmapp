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
  createHotelSchema,
  saveHotelInspectionSchema,
  updateHotelStatusSchema,
} from "@/modules/hotels/schemas";
import {
  createHotel,
  deleteHotel,
  saveHotelInspection,
  updateHotelBooking,
} from "@/modules/hotels/service";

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

export async function saveHotelInspectionAction(
  raw: unknown
): Promise<ActionResult<{ id: string; totalBlockableRooms: number; answeredCount: number }>> {
  try {
    const actor = await requireSession();
    const parsed = saveHotelInspectionSchema.parse(raw);
    const res = await saveHotelInspection(actor, parsed, await getMeta());
    revalidatePath("/hotels");
    if (parsed.surveyId) revalidatePath(`/surveys/${parsed.surveyId}`);
    revalidatePath("/");
    return actionSuccess(res);
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function deleteHotelAction(
  hotelId: string
): Promise<ActionResult<{ deleted: true }>> {
  try {
    const actor = await requireSession();
    const id = z.string().uuid().parse(hotelId);
    await deleteHotel(actor, id, await getMeta());
    revalidatePath("/hotels");
    revalidatePath("/");
    return actionSuccess({ deleted: true });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}
