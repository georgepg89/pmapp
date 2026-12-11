import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/authz/permissions";
import { listAuthorizedNegotiationThreads } from "@/modules/negotiations/service";
import { listSurveys } from "@/modules/surveys/service";
import { NegotiationsWorkspaceClient } from "./negotiations-client";

export default async function NegotiationsPage() {
  const actor = await requireSession();
  if (!hasPermission(actor, "negotiation:view")) {
    redirect("/");
  }

  const [threads, surveys] = await Promise.all([
    listAuthorizedNegotiationThreads(actor),
    listSurveys(actor),
  ]);

  return (
    <NegotiationsWorkspaceClient
      permissions={Array.from(actor.permissions)}
      surveys={surveys.map((s) => ({
        id: s.id,
        referenceNo: s.referenceNo,
        title: s.title,
      }))}
      threads={threads.map((t) => ({
        id: t.id,
        surveyRef: t.survey.referenceNo,
        surveyTitle: t.survey.title,
        title: t.title,
        counterpartyName: t.counterpartyName,
        currentStage: t.currentStage,
        confidentiality: t.confidentiality,
        entries: t.entries.map((e) => ({
          id: e.id,
          subject: e.subject,
          description: e.description,
          stage: e.stage,
          proposedAmount: e.proposedAmount ? e.proposedAmount.toFixed(2) : null,
          counterOfferAmount: e.counterOfferAmount ? e.counterOfferAmount.toFixed(2) : null,
          currency: e.currency,
          nextAction: e.nextAction,
          followUpDate: e.followUpDate ? e.followUpDate.toISOString() : null,
          confidentiality: e.confidentiality,
          authorName: e.createdBy.fullName,
          createdAt: e.createdAt.toISOString(),
          revisionCount: e.revisions.length,
          replies: e.replies.map((r) => ({
            id: r.id,
            body: r.body,
            authorName: r.author.fullName,
            createdAt: r.createdAt.toISOString(),
          })),
        })),
      }))}
    />
  );
}
