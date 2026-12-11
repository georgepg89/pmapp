import { NextRequest, NextResponse } from "next/server";
import { runScheduledReminderScan } from "@/modules/notifications/service";

function isAuthorizedCron(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret === "CHANGE_ME_CRON_BEARER_SECRET") {
    return false;
  }
  const authHeader = req.headers.get("authorization");
  return authHeader === `Bearer ${secret}`;
}

export async function POST(req: NextRequest) {
  if (!isAuthorizedCron(req)) {
    return NextResponse.json(
      { ok: false, error: { code: "UNAUTHORIZED", message: "Invalid cron secret." } },
      { status: 401 }
    );
  }

  try {
    const summary = await runScheduledReminderScan();
    return NextResponse.json({ ok: true, data: summary });
  } catch (err) {
    console.error("Reminder cron error:", err);
    return NextResponse.json(
      { ok: false, error: { code: "INTERNAL_ERROR", message: "Reminder scan failed." } },
      { status: 500 }
    );
  }
}

// Vercel Cron invokes GET by default; support GET with identical Bearer authentication.
export async function GET(req: NextRequest) {
  return POST(req);
}
