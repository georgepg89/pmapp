import { NextRequest, NextResponse } from "next/server";
import { ConfidentialEntityType, ConfidentialityLevel } from "@prisma/client";
import { z } from "zod";
import { requireSession, AuthenticationError } from "@/lib/auth/session";
import { AuthorizationError } from "@/lib/authz/permissions";
import { uploadPrivateAttachment } from "@/modules/attachments/service";

const uploadMetaSchema = z.object({
  entityType: z.nativeEnum(ConfidentialEntityType),
  entityId: z.string().uuid(),
  surveyId: z.string().uuid().optional().nullable(),
  confidentiality: z.nativeEnum(ConfidentialityLevel).default("INTERNAL"),
  parentAttachmentId: z.string().uuid().optional().nullable(),
});

export async function POST(req: NextRequest) {
  try {
    const actor = await requireSession();
    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { ok: false, error: { code: "VALIDATION_ERROR", message: "A file upload is required." } },
        { status: 400 }
      );
    }

    const parsed = uploadMetaSchema.safeParse({
      entityType: formData.get("entityType"),
      entityId: formData.get("entityId"),
      surveyId: formData.get("surveyId") || null,
      confidentiality: formData.get("confidentiality") || "INTERNAL",
      parentAttachmentId: formData.get("parentAttachmentId") || null,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: { code: "VALIDATION_ERROR", message: "Invalid attachment metadata." } },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const forwarded = req.headers.get("x-forwarded-for");
    const ipAddress = forwarded ? forwarded.split(",")[0]?.trim() : req.headers.get("x-real-ip");

    const attachment = await uploadPrivateAttachment(
      actor,
      {
        ...parsed.data,
        fileName: file.name,
        declaredMimeType: file.type,
        buffer,
      },
      { ipAddress, userAgent: req.headers.get("user-agent") }
    );

    return NextResponse.json({ ok: true, data: attachment }, { status: 201 });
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
    const message = err instanceof Error ? err.message : "Upload failed.";
    return NextResponse.json(
      { ok: false, error: { code: "VALIDATION_ERROR", message } },
      { status: 400 }
    );
  }
}
