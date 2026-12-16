import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { isWebPushConfigured, sendPushToUsers } from "@/lib/push/web-push";

export const dynamic = "force-dynamic";

export async function POST() {
  const actor = await getCurrentActor();
  if (!actor) {
    return NextResponse.json(
      { ok: false, error: { code: "UNAUTHENTICATED", message: "Authentication required." } },
      { status: 401 }
    );
  }

  if (!isWebPushConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "NOT_CONFIGURED",
          message: "Mobile push notifications are not configured on the server yet.",
        },
      },
      { status: 503 }
    );
  }

  const result = await sendPushToUsers([actor.userId], {
    title: "Project Kochi — Test Mobile Alert",
    body: `Hello ${actor.fullName}! Mobile pop-up alerts are active on this device.`,
    url: "/notifications",
    tag: "project-kochi-test",
    confidentiality: "GENERAL",
  });

  return NextResponse.json({ ok: true, data: result });
}
