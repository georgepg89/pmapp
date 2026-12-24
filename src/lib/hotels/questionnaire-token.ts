import crypto from "crypto";

function getSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    process.env.AUTH_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    "project-kochi-hotel-questionnaire-v1"
  );
}

/**
 * Generates a compact URL-safe HMAC signature for a specific hotel ID so
 * external hotel managers can only submit to the exact hotel link shared with them.
 */
export function signHotelQuestionnaireToken(hotelId: string): string {
  return crypto
    .createHmac("sha256", getSecret())
    .update(`hotel-q:${hotelId}`)
    .digest("base64url")
    .slice(0, 24);
}

export function verifyHotelQuestionnaireToken(hotelId: string, sig: string): boolean {
  if (!hotelId || !sig) return false;
  const expected = signHotelQuestionnaireToken(hotelId);
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(sig, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
