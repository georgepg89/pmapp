import crypto from "crypto";

function getSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    process.env.AUTH_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    "project-kochi-venue-questionnaire-v1"
  );
}

export function signVenueQuestionnaireToken(surveyId: string): string {
  return crypto
    .createHmac("sha256", getSecret())
    .update(`venue-q:${surveyId}`)
    .digest("base64url")
    .slice(0, 24);
}

export function verifyVenueQuestionnaireToken(surveyId: string, sig: string): boolean {
  if (!surveyId || !sig) return false;
  const expected = signVenueQuestionnaireToken(surveyId);
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(sig, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
