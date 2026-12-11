import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";

export async function GET() {
  const actor = await getCurrentActor();
  if (!actor) {
    return NextResponse.json(
      { ok: false, error: { code: "UNAUTHORIZED", message: "Not authenticated" } },
      { status: 401 }
    );
  }

  return NextResponse.json({
    ok: true,
    data: {
      userId: actor.userId,
      loginId: actor.loginId,
      email: actor.email,
      fullName: actor.fullName,
      jobTitle: actor.jobTitle,
      department: actor.department,
      mustChangePassword: actor.mustChangePassword,
      roles: actor.roles,
      permissions: Array.from(actor.permissions),
    },
  });
}
