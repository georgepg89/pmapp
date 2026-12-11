import { NextRequest, NextResponse } from "next/server";
import { clearSessionCookie, getCurrentActor } from "@/lib/auth/session";
import { logoutActor } from "@/modules/users/service";

export async function POST(req: NextRequest) {
  const actor = await getCurrentActor();
  if (actor) {
    const forwarded = req.headers.get("x-forwarded-for");
    const ipAddress = forwarded
      ? forwarded.split(",")[0]?.trim()
      : req.headers.get("x-real-ip");
    await logoutActor(actor, {
      ipAddress,
      userAgent: req.headers.get("user-agent"),
    });
  }
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
