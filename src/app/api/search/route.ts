import { NextRequest, NextResponse } from "next/server";
import { ConfidentialityLevel } from "@prisma/client";
import { z } from "zod";
import { AuthenticationError, requireSession } from "@/lib/auth/session";
import { executeGlobalSearch } from "@/modules/search/service";

const querySchema = z.object({
  q: z.string().trim().min(1).max(200),
  confidentiality: z.nativeEnum(ConfidentialityLevel).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const actor = await requireSession();
    const parsed = querySchema.safeParse({
      q: req.nextUrl.searchParams.get("q") ?? "",
      confidentiality: req.nextUrl.searchParams.get("confidentiality") || undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: { code: "VALIDATION_ERROR", message: "Search query is required." } },
        { status: 400 }
      );
    }

    const results = await executeGlobalSearch(actor, {
      query: parsed.data.q,
      confidentiality: parsed.data.confidentiality,
    });

    return NextResponse.json({ ok: true, data: results });
  } catch (err) {
    if (err instanceof AuthenticationError) {
      return NextResponse.json(
        { ok: false, error: { code: "UNAUTHORIZED", message: err.message } },
        { status: 401 }
      );
    }
    return NextResponse.json(
      { ok: false, error: { code: "INTERNAL_ERROR", message: "Search failed." } },
      { status: 500 }
    );
  }
}
