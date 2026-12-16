import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { getUnreadNotificationsSummary } from "@/modules/notifications/service";

export const dynamic = "force-dynamic";

export async function GET() {
  const actor = await getCurrentActor();
  if (!actor) {
    return NextResponse.json(
      { ok: false, error: { code: "UNAUTHENTICATED", message: "Authentication required." } },
      { status: 401 }
    );
  }

  const summary = await getUnreadNotificationsSummary(actor, 10);
  return NextResponse.json({ ok: true, data: summary });
}
