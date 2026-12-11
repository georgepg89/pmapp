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
  addNegotiationEntrySchema,
  addNegotiationReplySchema,
  createNegotiationThreadSchema,
  editNegotiationEntrySchema,
} from "@/modules/negotiations/schemas";
import {
  addNegotiationEntry,
  addNegotiationReply,
  createNegotiationThread,
  editNegotiationEntry,
} from "@/modules/negotiations/service";

async function getMeta() {
  const hdrs = await headers();
  const forwarded = hdrs.get("x-forwarded-for");
  return {
    ipAddress: forwarded ? forwarded.split(",")[0]?.trim() : hdrs.get("x-real-ip"),
    userAgent: hdrs.get("user-agent"),
  };
}

export async function createNegotiationThreadAction(
  raw: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireSession();
    const parsed = createNegotiationThreadSchema.parse(raw);
    const thread = await createNegotiationThread(actor, parsed, await getMeta());
    revalidatePath("/negotiations");
    revalidatePath(`/surveys/${parsed.surveyId}`);
    return actionSuccess({ id: thread.id });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function addNegotiationEntryAction(
  raw: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireSession();
    const parsed = addNegotiationEntrySchema.parse(raw);
    const entry = await addNegotiationEntry(actor, parsed, await getMeta());
    revalidatePath("/negotiations");
    return actionSuccess({ id: entry.id });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function editNegotiationEntryAction(
  raw: unknown
): Promise<ActionResult<{ edited: true }>> {
  try {
    const actor = await requireSession();
    const parsed = editNegotiationEntrySchema.parse(raw);
    await editNegotiationEntry(actor, parsed, await getMeta());
    revalidatePath("/negotiations");
    return actionSuccess({ edited: true });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function addNegotiationReplyAction(
  raw: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireSession();
    const parsed = addNegotiationReplySchema.parse(raw);
    const reply = await addNegotiationReply(actor, parsed, await getMeta());
    revalidatePath("/negotiations");
    return actionSuccess({ id: reply.id });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}
