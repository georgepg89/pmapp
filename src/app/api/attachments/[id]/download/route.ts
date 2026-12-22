import { NextRequest, NextResponse } from "next/server";
import { AuthenticationError, requireSession } from "@/lib/auth/session";
import { AuthorizationError } from "@/lib/authz/permissions";
import { downloadPrivateAttachment } from "@/modules/attachments/service";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireSession();
    const { id } = await context.params;

    const forwarded = req.headers.get("x-forwarded-for");
    const ipAddress = forwarded ? forwarded.split(",")[0]?.trim() : req.headers.get("x-real-ip");

    const result = await downloadPrivateAttachment(actor, id, {
      ipAddress,
      userAgent: req.headers.get("user-agent"),
    });

    const encodedName = encodeURIComponent(result.fileName);
    const wantsInline = req.nextUrl.searchParams.get("inline") === "1";
    const isSafeInlineImage =
      wantsInline &&
      (result.mimeType === "image/jpeg" ||
        result.mimeType === "image/png" ||
        result.mimeType === "image/webp" ||
        result.mimeType === "image/gif");

    return new NextResponse(new Uint8Array(result.buffer), {
      status: 200,
      headers: {
        "Content-Type": result.mimeType,
        "Content-Disposition": `${isSafeInlineImage ? "inline" : "attachment"}; filename="${result.fileName}"; filename*=UTF-8''${encodedName}`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store, max-age=0",
      },
    });
  } catch (err) {
    if (err instanceof AuthenticationError) {
      return NextResponse.json(
        { ok: false, error: { code: "UNAUTHORIZED", message: err.message } },
        { status: 401 }
      );
    }
    if (err instanceof AuthorizationError) {
      return NextResponse.json(
        { ok: false, error: { code: err.code, message: err.message } },
        { status: err.code === "NOT_FOUND" ? 404 : 403 }
      );
    }
    console.error("Attachment download error:", err);
    return NextResponse.json(
      { ok: false, error: { code: "INTERNAL_ERROR", message: "Unable to download file." } },
      { status: 500 }
    );
  }
}
