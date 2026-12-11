"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  applyChecklistTemplateAction,
  saveChecklistResponseAction,
} from "@/modules/checklists/actions";

export interface ChecklistResponseRow {
  id: string;
  itemNameSnapshot: string;
  categorySnapshot: string;
  responseTypeSnapshot: string;
  optionsSnapshot: string[] | null;
  isMandatorySnapshot: boolean;
  status: string;
  responseValue: string | null;
  numericValue: string | null;
  dateValue: string | null;
  comments: string | null;
  completedByName: string | null;
}

export function SurveyChecklistTab({
  surveyId,
  responses,
  templates,
  canEdit,
}: {
  surveyId: string;
  responses: ChecklistResponseRow[];
  templates: Array<{ id: string; name: string; category: string }>;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [selectedTemplateId, setSelectedTemplateId] = React.useState(
    templates[0]?.id ?? ""
  );
  const [feedback, setFeedback] = React.useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  async function handleApplyTemplate() {
    if (!selectedTemplateId) return;
    setFeedback(null);
    const res = await applyChecklistTemplateAction({
      surveyId,
      templateId: selectedTemplateId,
    });
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    setFeedback({
      type: "ok",
      text: `Added ${res.data.addedCount} inspection item(s) to this survey.`,
    });
    router.refresh();
  }

  return (
    <div className="space-y-6">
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

      {canEdit && templates.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Apply Inspection Checklist Template</CardTitle>
            <CardDescription>
              Instantiate reusable inspection questions onto this location survey.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <select
              className="h-9 flex-1 rounded-md border border-input bg-card px-2 text-sm"
              value={selectedTemplateId}
              onChange={(e) => setSelectedTemplateId(e.target.value)}
            >
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.category})
                </option>
              ))}
            </select>
            <Button onClick={handleApplyTemplate}>Apply Template</Button>
          </CardContent>
        </Card>
      )}

      <div className="space-y-3">
        {responses.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              No inspection checklist items added yet. Apply a checklist template above.
            </CardContent>
          </Card>
        ) : (
          responses.map((item) => (
            <ChecklistItemCard
              key={item.id}
              surveyId={surveyId}
              item={item}
              canEdit={canEdit}
              onFeedback={setFeedback}
            />
          ))
        )}
      </div>
    </div>
  );
}

function ChecklistItemCard({
  surveyId,
  item,
  canEdit,
  onFeedback,
}: {
  surveyId: string;
  item: ChecklistResponseRow;
  canEdit: boolean;
  onFeedback: (fb: { type: "ok" | "err"; text: string }) => void;
}) {
  const router = useRouter();
  const [status, setStatus] = React.useState(item.status);
  const [responseValue, setResponseValue] = React.useState(item.responseValue ?? "");
  const [numericValue, setNumericValue] = React.useState(item.numericValue ?? "");
  const [dateValue, setDateValue] = React.useState(
    item.dateValue ? item.dateValue.slice(0, 10) : ""
  );
  const [comments, setComments] = React.useState(item.comments ?? "");
  const [saving, setSaving] = React.useState(false);

  async function handleSave() {
    setSaving(true);
    const res = await saveChecklistResponseAction(
      {
        responseId: item.id,
        status,
        responseValue: responseValue || null,
        numericValue: numericValue ? Number(numericValue) : null,
        dateValue: dateValue || null,
        comments: comments || null,
      },
      surveyId
    );
    setSaving(false);
    if (!res.ok) {
      onFeedback({ type: "err", text: res.error.message });
      return;
    }
    onFeedback({ type: "ok", text: `Saved "${item.itemNameSnapshot}".` });
    router.refresh();
  }

  return (
    <Card>
      <CardContent className="space-y-3 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-medium text-sm">
              {item.itemNameSnapshot}
              {item.isMandatorySnapshot && <span className="ml-1 text-red-600">*</span>}
            </span>
            <div className="text-xs text-muted-foreground">
              {item.categorySnapshot} • {item.responseTypeSnapshot}
              {item.completedByName ? ` • Completed by ${item.completedByName}` : ""}
            </div>
          </div>
          <Badge variant={item.status === "COMPLETED" ? "success" : "outline"}>
            {item.status}
          </Badge>
        </div>

        <div className="grid gap-2 md:grid-cols-12">
          <select
            disabled={!canEdit}
            className="h-9 rounded-md border border-input bg-card px-2 text-xs md:col-span-3"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="PENDING">Pending</option>
            <option value="COMPLETED">Completed</option>
            <option value="FLAGGED">Flagged</option>
            <option value="NOT_APPLICABLE">Not Applicable</option>
          </select>

          <div className="md:col-span-4">
            {item.responseTypeSnapshot === "YES_NO" && (
              <select
                disabled={!canEdit}
                className="h-9 w-full rounded-md border border-input bg-card px-2 text-xs"
                value={responseValue}
                onChange={(e) => setResponseValue(e.target.value)}
              >
                <option value="">Select Yes / No...</option>
                <option value="Yes">Yes</option>
                <option value="No">No</option>
              </select>
            )}
            {item.responseTypeSnapshot === "PASS_FAIL" && (
              <select
                disabled={!canEdit}
                className="h-9 w-full rounded-md border border-input bg-card px-2 text-xs"
                value={responseValue}
                onChange={(e) => setResponseValue(e.target.value)}
              >
                <option value="">Select Pass / Fail...</option>
                <option value="Pass">Pass</option>
                <option value="Fail">Fail</option>
              </select>
            )}
            {item.responseTypeSnapshot === "SATISFACTORY_UNSATISFACTORY" && (
              <select
                disabled={!canEdit}
                className="h-9 w-full rounded-md border border-input bg-card px-2 text-xs"
                value={responseValue}
                onChange={(e) => setResponseValue(e.target.value)}
              >
                <option value="">Select rating...</option>
                <option value="Satisfactory">Satisfactory</option>
                <option value="Unsatisfactory">Unsatisfactory</option>
              </select>
            )}
            {item.responseTypeSnapshot === "DROPDOWN" && (
              <select
                disabled={!canEdit}
                className="h-9 w-full rounded-md border border-input bg-card px-2 text-xs"
                value={responseValue}
                onChange={(e) => setResponseValue(e.target.value)}
              >
                <option value="">Select option...</option>
                {(item.optionsSnapshot ?? []).map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            )}
            {item.responseTypeSnapshot === "NUMERIC" && (
              <Input
                disabled={!canEdit}
                type="number"
                step="any"
                placeholder="Numeric reading"
                value={numericValue}
                onChange={(e) => setNumericValue(e.target.value)}
              />
            )}
            {item.responseTypeSnapshot === "DATE" && (
              <Input
                disabled={!canEdit}
                type="date"
                value={dateValue}
                onChange={(e) => setDateValue(e.target.value)}
              />
            )}
            {(item.responseTypeSnapshot === "TEXT" ||
              item.responseTypeSnapshot === "NOT_APPLICABLE") && (
              <Input
                disabled={!canEdit}
                placeholder="Response details"
                value={responseValue}
                onChange={(e) => setResponseValue(e.target.value)}
              />
            )}
          </div>

          <Input
            disabled={!canEdit}
            className="md:col-span-4"
            placeholder="Inspector comments"
            value={comments}
            onChange={(e) => setComments(e.target.value)}
          />

          {canEdit && (
            <Button
              size="sm"
              className="md:col-span-1"
              disabled={saving}
              onClick={handleSave}
            >
              Save
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
