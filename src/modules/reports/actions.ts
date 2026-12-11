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
import { generateWeeklyReport } from "@/modules/reports/service";

const generateReportSchema = z
  .object({
    title: z.string().trim().max(200).optional(),
    periodStart: z.coerce.date(),
    periodEnd: z.coerce.date(),
  })
  .refine((v) => v.periodEnd >= v.periodStart, {
    message: "End date must be on or after start date.",
  });

export async function generateWeeklyReportAction(
  raw: unknown
): Promise<ActionResult<{ id: string; referenceNo: string }>> {
  try {
    const actor = await requireSession();
    const parsed = generateReportSchema.parse(raw);
    const hdrs = await headers();
    const forwarded = hdrs.get("x-forwarded-for");

    const saved = await generateWeeklyReport(
      actor,
      {
        title: parsed.title || undefined,
        periodStart: parsed.periodStart,
        periodEnd: parsed.periodEnd,
      },
      {
        ipAddress: forwarded ? forwarded.split(",")[0]?.trim() : hdrs.get("x-real-ip"),
        userAgent: hdrs.get("user-agent"),
      }
    );

    revalidatePath("/reports");
    return actionSuccess({ id: saved.id, referenceNo: saved.referenceNo });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}
