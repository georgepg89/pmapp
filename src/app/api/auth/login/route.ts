import { NextRequest, NextResponse } from "next/server";
import { setSessionCookie } from "@/lib/auth/session";
import { loginSchema } from "@/modules/users/schemas";
import { authenticateWithCredentials } from "@/modules/users/service";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "Please provide a valid User ID and password.",
          },
        },
        { status: 400 }
      );
    }

    const forwarded = req.headers.get("x-forwarded-for");
    const ipAddress = forwarded
      ? forwarded.split(",")[0]?.trim()
      : req.headers.get("x-real-ip") ?? "unknown";

    const result = await authenticateWithCredentials(
      parsed.data.loginId,
      parsed.data.password,
      {
        ipAddress,
        userAgent: req.headers.get("user-agent"),
      },
      parsed.data.rememberMe
    );

    if (!result.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: result.status === 429 ? "RATE_LIMITED" : "UNAUTHORIZED",
            message: result.message,
          },
        },
        { status: result.status }
      );
    }

    await setSessionCookie(result.rawToken, result.expiresAt);

    return NextResponse.json({
      ok: true,
      data: {
        userId: result.userId,
        mustChangePassword: result.mustChangePassword,
      },
    });
  } catch (err) {
    console.error("Login handler failure:", err);
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "Unable to process sign-in request.",
        },
      },
      { status: 500 }
    );
  }
}
