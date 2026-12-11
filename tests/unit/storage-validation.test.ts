import { describe, expect, it } from "vitest";
import { sanitizeFileName, validateUploadBuffer } from "@/lib/storage/validation";

describe("Private upload validation", () => {
  it("sanitizes path traversal and illegal filename characters", () => {
    expect(sanitizeFileName("../../secret/report?.pdf")).toBe("report_.pdf");
  });

  it("accepts valid PDF and PNG magic-byte headers", async () => {
    const pdfHeader = Buffer.from("%PDF-1.4\n%fake-pdf-body", "utf8");
    const pdfResult = await validateUploadBuffer({
      fileName: "site-plan.pdf",
      declaredMimeType: "application/pdf",
      buffer: pdfHeader,
    });
    expect(pdfResult.mimeType).toBe("application/pdf");
    expect(pdfResult.sha256).toHaveLength(64);

    // Valid 8-byte PNG signature + 4-byte IHDR length + "IHDR" + 13-byte IHDR payload
    const pngHeader = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      0x00, 0x00, 0x00, 0x0d,
      0x49, 0x48, 0x44, 0x52,
      0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
      0x08, 0x06, 0x00, 0x00, 0x00,
    ]);
    const pngResult = await validateUploadBuffer({
      fileName: "photo.png",
      declaredMimeType: "image/png",
      buffer: pngHeader,
    });
    expect(pngResult.mimeType).toBe("image/png");
  });

  it("rejects mismatched binary signatures (spoofed .pdf)", async () => {
    // Windows PE/MZ executable header disguised as .pdf
    const fakePdf = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]);
    await expect(
      validateUploadBuffer({
        fileName: "malware.pdf",
        declaredMimeType: "application/pdf",
        buffer: fakePdf,
      })
    ).rejects.toThrow();
  });

  it("rejects disallowed extensions such as .exe or .html", async () => {
    await expect(
      validateUploadBuffer({
        fileName: "script.html",
        declaredMimeType: "text/html",
        buffer: Buffer.from("<html><script>alert(1)</script></html>"),
      })
    ).rejects.toThrow();
  });
});
