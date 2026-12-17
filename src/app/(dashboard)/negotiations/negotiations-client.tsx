"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { MessageSquarePlus, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateTimeIST } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  addNegotiationEntryAction,
  addNegotiationReplyAction,
  createNegotiationThreadAction,
} from "@/modules/negotiations/actions";

const STAGES = [
  "NOT_STARTED",
  "INITIAL_DISCUSSION",
  "PROPOSAL_SUBMITTED",
  "UNDER_NEGOTIATION",
  "COUNTEROFFER_RECEIVED",
  "AWAITING_APPROVAL",
  "AGREED",
  "REJECTED",
  "ON_HOLD",
  "CLOSED",
] as const;

interface ThreadView {
  id: string;
  surveyRef: string;
  surveyTitle: string;
  title: string;
  counterpartyName: string | null;
  currentStage: string;
  confidentiality: string;
  entries: Array<{
    id: string;
    subject: string;
    description: string;
    stage: string;
    proposedAmount: string | null;
    counterOfferAmount: string | null;
    currency: string;
    nextAction: string | null;
    followUpDate: string | null;
    confidentiality: string;
    authorName: string;
    createdAt: string;
    revisionCount: number;
    replies: Array<{
      id: string;
      body: string;
      authorName: string;
      createdAt: string;
    }>;
  }>;
}

export function NegotiationsWorkspaceClient({
  threads,
  surveys,
  permissions,
}: {
  threads: ThreadView[];
  surveys: Array<{ id: string; referenceNo: string; title: string }>;
  permissions: string[];
}) {
  const router = useRouter();
  const permSet = React.useMemo(() => new Set(permissions), [permissions]);
  const [selectedId, setSelectedId] = React.useState(threads[0]?.id ?? "");
  const activeThread = threads.find((t) => t.id === selectedId) ?? threads[0];

  const [showNewThread, setShowNewThread] = React.useState(false);
  const [surveyId, setSurveyId] = React.useState(surveys[0]?.id ?? "");
  const [title, setTitle] = React.useState("");
  const [counterpartyName, setCounterpartyName] = React.useState("");

  const [subject, setSubject] = React.useState("");
  const [stage, setStage] = React.useState<(typeof STAGES)[number]>("INITIAL_DISCUSSION");
  const [description, setDescription] = React.useState("");
  const [proposedAmount, setProposedAmount] = React.useState("");
  const [counterOfferAmount, setCounterOfferAmount] = React.useState("");
  const [nextAction, setNextAction] = React.useState("");
  const [followUpDate, setFollowUpDate] = React.useState("");
  const [replyDrafts, setReplyDrafts] = React.useState<Record<string, string>>({});
  const [feedback, setFeedback] = React.useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  async function handleCreateThread(e: React.FormEvent) {
    e.preventDefault();
    const res = await createNegotiationThreadAction({
      surveyId,
      title,
      counterpartyName,
      confidentiality: "CONFIDENTIAL",
    });
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    setShowNewThread(false);
    setTitle("");
    setCounterpartyName("");
    setSelectedId(res.data.id);
    setFeedback({ type: "ok", text: "Negotiation thread created." });
    router.refresh();
  }

  async function handleAddEntry(e: React.FormEvent) {
    e.preventDefault();
    if (!activeThread) return;
    const res = await addNegotiationEntryAction({
      threadId: activeThread.id,
      subject,
      description,
      stage,
      proposedAmount: proposedAmount ? Number(proposedAmount) : null,
      counterOfferAmount: counterOfferAmount ? Number(counterOfferAmount) : null,
      nextAction,
      followUpDate: followUpDate || null,
      confidentiality: "CONFIDENTIAL",
    });
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    setSubject("");
    setDescription("");
    setProposedAmount("");
    setCounterOfferAmount("");
    setNextAction("");
    setFeedback({ type: "ok", text: "Negotiation entry logged." });
    router.refresh();
  }

  async function handleReply(entryId: string) {
    const body = replyDrafts[entryId]?.trim();
    if (!body) return;
    const res = await addNegotiationReplyAction({
      entryId,
      body,
      confidentiality: "CONFIDENTIAL",
    });
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    setReplyDrafts((prev) => ({ ...prev, [entryId]: "" }));
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Negotiation Tracking</h1>
          <p className="text-sm text-muted-foreground">
            Chronological commercial logs, counteroffers, threaded discussions, and preserved revision history.
          </p>
        </div>
        {permSet.has("negotiation:create") && surveys.length > 0 && (
          <Button onClick={() => setShowNewThread((v) => !v)}>
            <Plus className="h-4 w-4" />
            {showNewThread ? "Cancel" : "New Negotiation Thread"}
          </Button>
        )}
      </div>

      {feedback && (
        <div
          className={`rounded-md border p-3 text-sm ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {showNewThread && (
        <Card>
          <CardHeader>
            <CardTitle>Start Negotiation Thread</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateThread} className="grid gap-3 md:grid-cols-3">
              <select
                className="h-9 rounded-md border border-input bg-card px-2 text-sm"
                value={surveyId}
                onChange={(e) => setSurveyId(e.target.value)}
              >
                {surveys.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.referenceNo} — {s.title}
                  </option>
                ))}
              </select>
              <Input
                required
                placeholder="Negotiation Subject / Lease Terms"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
              <Input
                placeholder="Counterparty Name"
                value={counterpartyName}
                onChange={(e) => setCounterpartyName(e.target.value)}
              />
              <div className="md:col-span-3">
                <Button type="submit">Create Thread</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Threads ({threads.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {threads.length === 0 ? (
              <p className="text-xs text-muted-foreground">No authorized negotiation threads.</p>
            ) : (
              threads.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedId(t.id)}
                  className={`w-full rounded-md border p-2.5 text-left text-xs ${
                    activeThread?.id === t.id
                      ? "border-primary bg-primary/10"
                      : "border-border hover:bg-accent"
                  }`}
                >
                  <div className="font-semibold">{t.title}</div>
                  <div className="text-muted-foreground">
                    {t.surveyRef} • {t.currentStage}
                  </div>
                </button>
              ))
            )}
          </CardContent>
        </Card>

        {activeThread && (
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle>{activeThread.title}</CardTitle>
                    <CardDescription>
                      {activeThread.surveyRef} ({activeThread.surveyTitle})
                      {activeThread.counterpartyName
                        ? ` • Counterparty: ${activeThread.counterpartyName}`
                        : ""}
                    </CardDescription>
                  </div>
                  <div className="flex gap-2">
                    <Badge>{activeThread.currentStage}</Badge>
                    <Badge variant="warning">{activeThread.confidentiality}</Badge>
                  </div>
                </div>
              </CardHeader>
              {permSet.has("negotiation:create") && (
                <CardContent className="border-t border-border pt-4">
                  <form onSubmit={handleAddEntry} className="grid gap-2 md:grid-cols-3">
                    <Input
                      required
                      placeholder="Update subject *"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                    />
                    <select
                      className="h-9 rounded-md border border-input bg-card px-2 text-xs"
                      value={stage}
                      onChange={(e) => setStage(e.target.value as (typeof STAGES)[number])}
                    >
                      {STAGES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                    <Input
                      type="date"
                      value={followUpDate}
                      onChange={(e) => setFollowUpDate(e.target.value)}
                    />
                    <Input
                      type="number"
                      step="any"
                      placeholder="Proposed Amount"
                      value={proposedAmount}
                      onChange={(e) => setProposedAmount(e.target.value)}
                    />
                    <Input
                      type="number"
                      step="any"
                      placeholder="Counteroffer Amount"
                      value={counterOfferAmount}
                      onChange={(e) => setCounterOfferAmount(e.target.value)}
                    />
                    <Input
                      placeholder="Next Action"
                      value={nextAction}
                      onChange={(e) => setNextAction(e.target.value)}
                    />
                    <textarea
                      required
                      rows={2}
                      className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm md:col-span-3"
                      placeholder="Negotiation update details..."
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                    />
                    <div className="md:col-span-3">
                      <Button type="submit" size="sm">
                        Post Negotiation Update
                      </Button>
                    </div>
                  </form>
                </CardContent>
              )}
            </Card>

            {activeThread.entries.map((entry) => (
              <Card key={entry.id}>
                <CardContent className="space-y-3 pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold text-sm">{entry.subject}</span>
                      <div className="text-xs text-muted-foreground">
                        {entry.authorName} • {formatDateTimeIST(entry.createdAt)}
                        {entry.revisionCount > 0 && ` • ${entry.revisionCount} preserved revision(s)`}
                      </div>
                    </div>
                    <Badge variant="outline">{entry.stage}</Badge>
                  </div>
                  <p className="text-sm whitespace-pre-wrap">{entry.description}</p>
                  {(entry.proposedAmount || entry.counterOfferAmount || entry.nextAction) && (
                    <div className="flex flex-wrap gap-4 rounded-md bg-muted/50 px-3 py-2 text-xs">
                      {entry.proposedAmount && (
                        <span>
                          Proposed: <strong>{entry.currency} {entry.proposedAmount}</strong>
                        </span>
                      )}
                      {entry.counterOfferAmount && (
                        <span>
                          Counteroffer: <strong>{entry.currency} {entry.counterOfferAmount}</strong>
                        </span>
                      )}
                      {entry.nextAction && <span>Next Action: {entry.nextAction}</span>}
                      {entry.followUpDate && (
                        <span>Follow-up: {entry.followUpDate.slice(0, 10)}</span>
                      )}
                    </div>
                  )}

                  {entry.replies.length > 0 && (
                    <div className="space-y-2 border-l-2 border-border pl-3 text-xs">
                      {entry.replies.map((r) => (
                        <div key={r.id}>
                          <span className="font-medium">{r.authorName}:</span> {r.body}
                        </div>
                      ))}
                    </div>
                  )}

                  {permSet.has("negotiation:reply") && (
                    <div className="flex gap-2">
                      <Input
                        placeholder="Add reply to discussion..."
                        value={replyDrafts[entry.id] ?? ""}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({ ...prev, [entry.id]: e.target.value }))
                        }
                      />
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleReply(entry.id)}
                      >
                        <MessageSquarePlus className="h-3.5 w-3.5" /> Reply
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
