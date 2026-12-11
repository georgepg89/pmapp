import { Resend } from "resend";
import { ConfidentialityLevel } from "@prisma/client";

export interface EmailDispatchPayload {
  to: string;
  subject: string;
  bodyText: string;
  actionUrl?: string | null;
  confidentiality: ConfidentialityLevel;
}

/**
 * Produces a confidentiality-safe email subject and body.
 * Confidential and Highly Confidential items NEVER include titles, figures, or notes in emails.
 */
export function buildSafeEmailContent(input: EmailDispatchPayload): {
  subject: string;
  text: string;
} {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const fullLink = input.actionUrl
    ? `${baseUrl.replace(/\/$/, "")}${input.actionUrl}`
    : baseUrl;

  const isRestricted =
    input.confidentiality === "CONFIDENTIAL" ||
    input.confidentiality === "HIGHLY_CONFIDENTIAL";

  if (isRestricted) {
    return {
      subject: "[Project Kochi] Confidential Action or Update Requires Your Attention",
      text: [
        "You have a new notification related to a confidential record in Project Kochi.",
        "For security reasons, details are omitted from email notifications.",
        "",
        `Sign in to review: ${fullLink}`,
      ].join("\n"),
    };
  }

  return {
    subject: `[Project Kochi] ${input.subject}`,
    text: [
      input.bodyText,
      "",
      `Open in Project Kochi: ${fullLink}`,
    ].join("\n"),
  };
}

export async function sendTransactionalEmail(
  input: EmailDispatchPayload
): Promise<{ sent: boolean; providerMessageId?: string; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || apiKey === "re_CHANGE_ME") {
    return {
      sent: false,
      error: "Email provider not configured (RESEND_API_KEY missing).",
    };
  }

  const from =
    process.env.EMAIL_FROM || "Project Kochi Notifications <notifications@company.local>";
  const safe = buildSafeEmailContent(input);

  try {
    const resend = new Resend(apiKey);
    const response = await resend.emails.send({
      from,
      to: input.to,
      subject: safe.subject,
      text: safe.text,
    });

    if (response.error) {
      return { sent: false, error: response.error.message };
    }
    return { sent: true, providerMessageId: response.data?.id };
  } catch (err) {
    return {
      sent: false,
      error: err instanceof Error ? err.message : "Email dispatch failed.",
    };
  }
}
