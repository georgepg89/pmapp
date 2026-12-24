import type { Metadata } from "next";
import { prisma } from "@/lib/db/prisma";
import { verifyVenueQuestionnaireToken } from "@/lib/surveys/venue-questionnaire-token";
import { VenueQuestionnaireClient } from "./venue-questionnaire-client";

export const metadata: Metadata = {
  title: "JW Event Questionnaire for Venue",
  description: "Online venue inspection and rental questionnaire for proposed venues.",
};

export const dynamic = "force-dynamic";

export default async function VenueQuestionnairePage({
  searchParams,
}: {
  searchParams: Promise<{ v?: string; sig?: string }>;
}) {
  const sp = await searchParams;
  const surveyId = sp.v?.trim() ?? "";
  const sig = sp.sig?.trim() ?? "";

  let prefill: {
    surveyId: string;
    sig: string;
    venueName: string;
    address: string;
    venueType: "INDOOR_HALL" | "EXHIBITION_HALL" | "OUTDOOR";
  } | null = null;
  let invalidLink = false;

  if (surveyId) {
    if (verifyVenueQuestionnaireToken(surveyId, sig)) {
      const survey = await prisma.survey.findFirst({
        where: { id: surveyId, deletedAt: null },
        select: { id: true, title: true, address: true, venueType: true },
      });
      if (survey) {
        prefill = {
          surveyId: survey.id,
          sig,
          venueName: survey.title,
          address: survey.address,
          venueType: survey.venueType === "OUTDOOR" ? "OUTDOOR" : "INDOOR_HALL",
        };
      } else {
        invalidLink = true;
      }
    } else {
      invalidLink = true;
    }
  }

  return <VenueQuestionnaireClient prefill={prefill} invalidLink={invalidLink} />;
}
