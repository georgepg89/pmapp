"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateTimeIST } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { addObservationAction } from "@/modules/surveys/actions";

export interface ObservationRow {
  id: string;
  type: string;
  title: string;
  content: string;
  confidentiality: string;
  authorName: string;
  createdAt: string;
}

export function SurveyObservationsTab({
  surveyId,
  items,
  mode,
  canCreate,
}: {
  surveyId: string;
  items: ObservationRow[];
  mode: "PROS_CONS" | "NOTES";
  canCreate: boolean;
}) {
  const router = useRouter();
  const [type, setType] = React.useState(
    mode === "NOTES" ? "OBSERVATION" : "ADVANTAGE"
  );
  const [title, setTitle] = React.useState("");
  const [content, setContent] = React.useState("");
  const [confidentiality, setConfidentiality] = React.useState("INTERNAL");
  const [feedback, setFeedback] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  const visibleItems = items.filter((item) =>
    mode === "NOTES" ? item.type === "OBSERVATION" : item.type !== "OBSERVATION"
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    const res = await addObservationAction({
      surveyId,
      type: mode === "NOTES" ? "OBSERVATION" : type,
      title,
      content,
      confidentiality,
    });
    setSaving(false);
    if (!res.ok) {
      setFeedback(res.error.message);
      return;
    }
    setTitle("");
    setContent("");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {canCreate && (
        <Card>
          <CardHeader>
            <CardTitle>
              {mode === "NOTES" ? "Add General Observation / Note" : "Add Pros, Cons, Opportunities or Risks"}
            </CardTitle>
            <CardDescription>
              Author, timestamp, and confidentiality classification are recorded automatically.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-3">
              {feedback && (
                <div className="rounded-md border border-red-200 bg-red-50 p-2 text-xs text-red-700">
                  {feedback}
                </div>
              )}
              <div className="grid gap-2 md:grid-cols-3">
                {mode === "PROS_CONS" && (
                  <select
                    className="h-9 rounded-md border border-input bg-card px-2 text-xs"
                    value={type}
                    onChange={(e) => setType(e.target.value)}
                  >
                    <option value="ADVANTAGE">Advantage (Pro)</option>
                    <option value="DISADVANTAGE">Disadvantage (Con)</option>
                    <option value="OPPORTUNITY">Opportunity</option>
                    <option value="RISK">Risk</option>
                  </select>
                )}
                <Input
                  required
                  className={mode === "NOTES" ? "md:col-span-2" : ""}
                  placeholder="Summary title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
                <select
                  className="h-9 rounded-md border border-input bg-card px-2 text-xs"
                  value={confidentiality}
                  onChange={(e) => setConfidentiality(e.target.value)}
                >
                  <option value="GENERAL">General</option>
                  <option value="INTERNAL">Internal</option>
                  <option value="CONFIDENTIAL">Confidential</option>
                  <option value="HIGHLY_CONFIDENTIAL">Highly Confidential</option>
                </select>
              </div>
              <textarea
                required
                rows={3}
                className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm"
                placeholder="Write observation details..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
              />
              <Button type="submit" disabled={saving}>
                {saving ? "Posting..." : "Save Entry"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="space-y-3">
        {visibleItems.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              No authorized entries recorded in this section.
            </CardContent>
          </Card>
        ) : (
          visibleItems.map((item) => (
            <Card key={item.id}>
              <CardContent className="space-y-2 pt-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        item.type === "ADVANTAGE" || item.type === "OPPORTUNITY"
                          ? "success"
                          : item.type === "RISK" || item.type === "DISADVANTAGE"
                            ? "destructive"
                            : "secondary"
                      }
                    >
                      {item.type}
                    </Badge>
                    <span className="font-medium text-sm">{item.title}</span>
                  </div>
                  <Badge variant="outline">{item.confidentiality}</Badge>
                </div>
                <p className="text-sm text-foreground whitespace-pre-wrap">{item.content}</p>
                <div className="text-xs text-muted-foreground">
                  {item.authorName} • {formatDateTimeIST(item.createdAt)}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
