import crypto from "node:crypto";
import path from "node:path";
import { fileTypeFromBuffer } from "file-type";

export const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "image/jpeg",
  "image/png",
]);

const EXTENSION_TO_MIME: Record<string, string> = {
  ".pdf": "application/pdf",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
};

export interface ValidatedUploadFile {
  safeFileName: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  buffer: Buffer;
}

export function sanitizeFileName(rawName: string): string {
  const base = path.basename(rawName).replace(/[\x00-\x1f\x7f<>:"/\\|?*]/g, "_");
  return base.slice(0, 200) || "document";
}

export function getMaxUploadBytes(): number {
  const mb = Number(process.env.MAX_UPLOAD_SIZE_MB ?? 25);
  const clamped = Number.isFinite(mb) && mb > 0 && mb <= 100 ? mb : 25;
  return clamped * 1024 * 1024;
}

/**
 * Validates file size, extension, and binary magic bytes before storing.
 */
export async function validateUploadBuffer(params: {
  fileName: string;
  declaredMimeType: string;
  buffer: Buffer;
}): Promise<ValidatedUploadFile> {
  const maxBytes = getMaxUploadBytes();
  if (params.buffer.byteLength === 0) {
    throw new Error("Uploaded file is empty.");
  }
  if (params.buffer.byteLength > maxBytes) {
    throw new Error(
      `File exceeds maximum allowed size of ${Math.round(maxBytes / (1024 * 1024))} MB.`
    );
  }

  const safeFileName = sanitizeFileName(params.fileName);
  const ext = path.extname(safeFileName).toLowerCase();
  const expectedMime = EXTENSION_TO_MIME[ext];

  if (!expectedMime) {
    throw new Error(
      "Unsupported file extension. Allowed formats: PDF, DOCX, XLSX, JPEG, PNG."
    );
  }

  let detected: Awaited<ReturnType<typeof fileTypeFromBuffer>>;
  try {
    detected = await fileTypeFromBuffer(params.buffer);
  } catch {
    throw new Error("Unable to verify binary file signature (corrupt or truncated file).");
  }
  if (!detected) {
    throw new Error("Unable to verify binary file signature.");
  }

  // OOXML (.docx / .xlsx) files are ZIP archives whose inner structure file-type identifies
  // as specific OOXML mime types or generic application/zip depending on zip header ordering.
  const isOoxml =
    expectedMime ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    expectedMime ===
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

  const signatureMatches =
    detected.mime === expectedMime ||
    (isOoxml && detected.mime === "application/zip");

  if (!signatureMatches || !ALLOWED_MIME_TYPES.has(expectedMime)) {
    throw new Error(
      `File binary signature (${detected.mime}) does not match expected format (${expectedMime}).`
    );
  }

  const sha256 = crypto.createHash("sha256").update(params.buffer).digest("hex");

  return {
    safeFileName,
    mimeType: expectedMime,
    sizeBytes: params.buffer.byteLength,
    sha256,
    buffer: params.buffer,
  };
}
