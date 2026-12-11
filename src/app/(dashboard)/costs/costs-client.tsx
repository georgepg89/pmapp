"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, CopyPlus, Download, Plus, Send, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  createCostCategoryAction,
  createCostEstimateAction,
  createCostVersionRevisionAction,
  reviewCostVersionAction,
  submitCostVersionAction,
  upsertCostLineItemAction,
} from "@/modules/costs/actions";

interface CostEstimateView {
  id: string;
  surveyId: string;
  surveyRef: string;
  surveyTitle: string;
  title: string;
  currency: string;
  confidentiality: string;
  versions: Array<{
    id: string;
    versionNumber: number;
    status: string;
    contingencyPercent: string;
    taxPercent: string;
    additionalCharges: string;
    subtotalAmount: string;
    contingencyAmount: string;
    taxAmount: string;
    grandTotalAmount: string;
    lineItems: Array<{
      id: string;
      categoryName: string;
      description: string;
      quantity: string;
      unit: string;
      unitPrice: string;
      lineTotal: string;
      vendorName: string | null;
      costStatus: string;
    }>;
  }>;
}

export function CostsWorkspaceClient({
  estimates,
  surveys,
  categories,
  permissions,
}: {
  estimates: CostEstimateView[];
  surveys: Array<{ id: string; referenceNo: string; title: string }>;
  categories: Array<{ id: string; name: string; code: string }>;
  permissions: string[];
}) {
  const router = useRouter();
  const permSet = React.useMemo(() => new Set(permissions), [permissions]);
  const [selectedEstimateId, setSelectedEstimateId] = React.useState(estimates[0]?.id ?? "");
  const activeEstimate =
    estimates.find((e) => e.id === selectedEstimateId) ?? estimates[0];

  const [selectedVersionId, setSelectedVersionId] = React.useState(
    activeEstimate?.versions[0]?.id ?? ""
  );

  React.useEffect(() => {
    if (activeEstimate && !activeEstimate.versions.some((v) => v.id === selectedVersionId)) {
      setSelectedVersionId(activeEstimate.versions[0]?.id ?? "");
    }
  }, [activeEstimate, selectedVersionId]);

  const activeVersion =
    activeEstimate?.versions.find((v) => v.id === selectedVersionId) ??
    activeEstimate?.versions[0];

  const [showNewEst, setShowNewEst] = React.useState(false);
  const [newSurveyId, setNewSurveyId] = React.useState(surveys[0]?.id ?? "");
  const [newTitle, setNewTitle] = React.useState("");
  const [newCurrency, setNewCurrency] = React.useState("USD");

  const [lineCatId, setLineCatId] = React.useState(categories[0]?.id ?? "");
  const [lineDesc, setLineDesc] = React.useState("");
  const [lineQty, setLineQty] = React.useState("1");
  const [lineUnit, setLineUnit] = React.useState("unit");
  const [linePrice, setLinePrice] = React.useState("0");
  const [lineStatus, setLineStatus] = React.useState("ESTIMATED");
  const [lineVendor, setLineVendor] = React.useState("");

  const [newCatCode, setNewCatCode] = React.useState("");
  const [newCatName, setNewCatName] = React.useState("");
  const [feedback, setFeedback] = React.useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  async function handleCreateEstimate(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const res = await createCostEstimateAction({
      surveyId: newSurveyId,
      title: newTitle,
      currency: newCurrency,
    });
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    setShowNewEst(false);
    setNewTitle("");
    setSelectedEstimateId(res.data.estimateId);
    setSelectedVersionId(res.data.versionId);
    setFeedback({ type: "ok", text: "Cost estimate created (v1 Draft)." });
    router.refresh();
  }

  async function handleAddLineItem(e: React.FormEvent) {
    e.preventDefault();
    if (!activeVersion) return;
    setFeedback(null);
    const res = await upsertCostLineItemAction({
      versionId: activeVersion.id,
      categoryId: lineCatId,
      description: lineDesc,
      quantity: Number(lineQty),
      unit: lineUnit,
      unitPrice: Number(linePrice),
      vendorName: lineVendor,
      costStatus: lineStatus,
    });
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    setLineDesc("");
    setLineVendor("");
    setFeedback({ type: "ok", text: `Line item saved. Grand Total: ${res.data.grandTotal}` });
    router.refresh();
  }

  async function handleCreateRevision() {
    if (!activeVersion) return;
    const res = await createCostVersionRevisionAction(activeVersion.id);
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    setSelectedVersionId(res.data.id);
    setFeedback({ type: "ok", text: `Created revision v${res.data.versionNumber} (Draft).` });
    router.refresh();
  }

  async function handleCreateCategory(e: React.FormEvent) {
    e.preventDefault();
    const res = await createCostCategoryAction({ code: newCatCode, name: newCatName });
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    setNewCatCode("");
    setNewCatName("");
    setFeedback({ type: "ok", text: "Cost category added." });
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Cost Estimator</h1>
          <p className="text-sm text-muted-foreground">
            Server-computed decimal estimates with immutable version history and approval workflows.
          </p>
        </div>
        {permSet.has("cost:create") && surveys.length > 0 && (
          <Button onClick={() => setShowNewEst((v) => !v)}>
            <Plus className="h-4 w-4" />
            {showNewEst ? "Cancel" : "New Cost Estimate"}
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

      {showNewEst && (
        <Card>
          <CardHeader>
            <CardTitle>Create Cost Estimate</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateEstimate} className="grid gap-3 md:grid-cols-3">
              <select
                className="h-9 rounded-md border border-input bg-card px-2 text-sm"
                value={newSurveyId}
                onChange={(e) => setNewSurveyId(e.target.value)}
              >
                {surveys.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.referenceNo} — {s.title}
                  </option>
                ))}
              </select>
              <Input
                required
                placeholder="Estimate Title (e.g. Initial CapEx Estimate)"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
              />
              <Input
                required
                placeholder="Currency (USD)"
                value={newCurrency}
                onChange={(e) => setNewCurrency(e.target.value.toUpperCase())}
              />
              <div className="md:col-span-3">
                <Button type="submit">Create Estimate</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Authorized Estimates</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {estimates.length === 0 ? (
                <p className="text-xs text-muted-foreground">No cost estimates yet.</p>
              ) : (
                estimates.map((est) => (
                  <button
                    key={est.id}
                    type="button"
                    onClick={() => setSelectedEstimateId(est.id)}
                    className={`w-full rounded-md border p-2.5 text-left text-xs ${
                      activeEstimate?.id === est.id
                        ? "border-primary bg-primary/10"
                        : "border-border hover:bg-accent"
                    }`}
                  >
                    <div className="font-semibold">{est.title}</div>
                    <div className="text-muted-foreground">
                      {est.surveyRef} • {est.currency}
                    </div>
                  </button>
                ))
              )}
            </CardContent>
          </Card>

          {permSet.has("cost:category_manage") && (
            <Card>
              <CardHeader>
                <CardTitle>Add Cost Category</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateCategory} className="space-y-2">
                  <Input
                    required
                    placeholder="CODE (e.g. SECURITY)"
                    value={newCatCode}
                    onChange={(e) => setNewCatCode(e.target.value.toUpperCase())}
                  />
                  <Input
                    required
                    placeholder="Category Name"
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                  />
                  <Button size="sm" type="submit" variant="outline" className="w-full">
                    Add Category
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}
        </div>

        {activeEstimate && activeVersion && (
          <div className="space-y-4">
            <Card>
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>
                    {activeEstimate.title} — v{activeVersion.versionNumber}
                  </CardTitle>
                  <CardDescription>
                    {activeEstimate.surveyRef} ({activeEstimate.surveyTitle}) • Currency:{" "}
                    {activeEstimate.currency}
                  </CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    className="h-8 rounded-md border border-input bg-card px-2 text-xs"
                    value={activeVersion.id}
                    onChange={(e) => setSelectedVersionId(e.target.value)}
                  >
                    {activeEstimate.versions.map((v) => (
                      <option key={v.id} value={v.id}>
                        Version {v.versionNumber} ({v.status})
                      </option>
                    ))}
                  </select>
                  <Badge variant={activeVersion.status === "APPROVED" ? "success" : "outline"}>
                    {activeVersion.status}
                  </Badge>
                  {permSet.has("cost:export") && (
                    <a
                      href={`/api/surveys/${activeEstimate.surveyId}/cost-estimates/${activeVersion.id}/export?format=xlsx`}
                      className="inline-flex h-8 items-center gap-1 rounded-md border border-input bg-card px-2.5 text-xs font-medium hover:bg-accent"
                    >
                      <Download className="h-3.5 w-3.5" /> Excel
                    </a>
                  )}
                  {permSet.has("cost:export") && (
                    <a
                      href={`/api/surveys/${activeEstimate.surveyId}/cost-estimates/${activeVersion.id}/export?format=pdf`}
                      className="inline-flex h-8 items-center gap-1 rounded-md border border-input bg-card px-2.5 text-xs font-medium hover:bg-accent"
                    >
                      <Download className="h-3.5 w-3.5" /> PDF
                    </a>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-3 rounded-md bg-muted/50 p-3 text-sm sm:grid-cols-4">
                  <div>
                    <div className="text-xs text-muted-foreground">Subtotal</div>
                    <div className="font-semibold">
                      {activeEstimate.currency} {activeVersion.subtotalAmount}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground">
                      Contingency ({activeVersion.contingencyPercent}%)
                    </div>
                    <div className="font-semibold">
                      {activeEstimate.currency} {activeVersion.contingencyAmount}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground">
                      Tax ({activeVersion.taxPercent}%)
                    </div>
                    <div className="font-semibold">
                      {activeEstimate.currency} {activeVersion.taxAmount}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground">Grand Total</div>
                    <div className="text-base font-bold text-primary">
                      {activeEstimate.currency} {activeVersion.grandTotalAmount}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {activeVersion.status === "DRAFT" && permSet.has("cost:edit") && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        const res = await submitCostVersionAction(activeVersion.id);
                        if (!res.ok) setFeedback({ type: "err", text: res.error.message });
                        else {
                          setFeedback({ type: "ok", text: "Version submitted for approval." });
                          router.refresh();
                        }
                      }}
                    >
                      <Send className="h-3.5 w-3.5" /> Submit for Approval
                    </Button>
                  )}
                  {(activeVersion.status === "SUBMITTED" || activeVersion.status === "DRAFT") &&
                    permSet.has("cost:approve") && (
                      <>
                        <Button
                          size="sm"
                          onClick={async () => {
                            const res = await reviewCostVersionAction({
                              versionId: activeVersion.id,
                              decision: "APPROVED",
                            });
                            if (!res.ok) setFeedback({ type: "err", text: res.error.message });
                            else {
                              setFeedback({ type: "ok", text: "Cost version approved and locked." });
                              router.refresh();
                            }
                          }}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Approve & Lock
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={async () => {
                            const res = await reviewCostVersionAction({
                              versionId: activeVersion.id,
                              decision: "REJECTED",
                              reason: "Revision requested by reviewer",
                            });
                            if (!res.ok) setFeedback({ type: "err", text: res.error.message });
                            else {
                              setFeedback({ type: "ok", text: "Cost version rejected." });
                              router.refresh();
                            }
                          }}
                        >
                          <XCircle className="h-3.5 w-3.5" /> Reject
                        </Button>
                      </>
                    )}
                  {permSet.has("cost:create") && (
                    <Button size="sm" variant="secondary" onClick={handleCreateRevision}>
                      <CopyPlus className="h-3.5 w-3.5" /> Clone New Revision
                    </Button>
                  )}
                </div>

                {activeVersion.status === "DRAFT" && permSet.has("cost:edit") && (
                  <form
                    onSubmit={handleAddLineItem}
                    className="grid gap-2 border-t border-border pt-4 md:grid-cols-12"
                  >
                    <select
                      className="h-9 rounded-md border border-input bg-card px-2 text-xs md:col-span-3"
                      value={lineCatId}
                      onChange={(e) => setLineCatId(e.target.value)}
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <Input
                      required
                      className="md:col-span-3"
                      placeholder="Item description *"
                      value={lineDesc}
                      onChange={(e) => setLineDesc(e.target.value)}
                    />
                    <Input
                      required
                      type="number"
                      step="any"
                      className="md:col-span-1"
                      placeholder="Qty"
                      value={lineQty}
                      onChange={(e) => setLineQty(e.target.value)}
                    />
                    <Input
                      required
                      className="md:col-span-1"
                      placeholder="Unit"
                      value={lineUnit}
                      onChange={(e) => setLineUnit(e.target.value)}
                    />
                    <Input
                      required
                      type="number"
                      step="any"
                      className="md:col-span-2"
                      placeholder="Unit Price"
                      value={linePrice}
                      onChange={(e) => setLinePrice(e.target.value)}
                    />
                    <select
                      className="h-9 rounded-md border border-input bg-card px-2 text-xs md:col-span-1"
                      value={lineStatus}
                      onChange={(e) => setLineStatus(e.target.value)}
                    >
                      <option value="ESTIMATED">Est.</option>
                      <option value="CONFIRMED">Conf.</option>
                    </select>
                    <Button type="submit" size="sm" className="md:col-span-1">
                      Add
                    </Button>
                  </form>
                )}

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-border uppercase text-muted-foreground">
                        <th className="py-2 pr-3">Category</th>
                        <th className="py-2 pr-3">Description</th>
                        <th className="py-2 pr-3">Qty / Unit</th>
                        <th className="py-2 pr-3">Unit Price</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2 text-right">Line Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {activeVersion.lineItems.map((li) => (
                        <tr key={li.id}>
                          <td className="py-2 pr-3 font-medium">{li.categoryName}</td>
                          <td className="py-2 pr-3">{li.description}</td>
                          <td className="py-2 pr-3">
                            {li.quantity} {li.unit}
                          </td>
                          <td className="py-2 pr-3 font-mono">{li.unitPrice}</td>
                          <td className="py-2 pr-3">
                            <Badge variant="outline">{li.costStatus}</Badge>
                          </td>
                          <td className="py-2 text-right font-mono font-semibold">
                            {li.lineTotal}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
