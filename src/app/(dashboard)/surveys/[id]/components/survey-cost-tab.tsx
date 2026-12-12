"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  CopyPlus,
  Download,
  Plus,
  Save,
  Send,
  Trash2,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  createCostEstimateAction,
  createCostVersionRevisionAction,
  deleteCostLineItemAction,
  reviewCostVersionAction,
  submitCostVersionAction,
  updateCostVersionRatesAction,
  upsertCostLineItemAction,
} from "@/modules/costs/actions";

export interface SurveyCostEstimateItem {
  id: string;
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
    notes: string | null;
    lineItems: Array<{
      id: string;
      categoryId: string;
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

const QUICK_ITEM_PRESETS = [
  { label: "Hall Rent", categoryCode: "HALL_RENT", description: "Hall / Venue Rent", unit: "day" },
  { label: "Parking", categoryCode: "PARKING", description: "Parking Area & Valet / Management", unit: "lump sum" },
  { label: "Audio / Video", categoryCode: "AUDIO_VIDEO", description: "Audio, Sound & LED / Video System", unit: "set" },
  { label: "Bio Toilets", categoryCode: "BIO_TOILETS", description: "Portable Bio Toilets & Maintenance", unit: "unit" },
  { label: "Generator / Power", categoryCode: "UTILITIES", description: "Power Backup / DG Set & Fuel", unit: "day" },
  { label: "Security & Labour", categoryCode: "LABOUR", description: "Event Staff, Security & Support Labour", unit: "person" },
] as const;

export function SurveyCostTab({
  surveyId,
  estimates,
  categories,
  permissions,
}: {
  surveyId: string;
  estimates: SurveyCostEstimateItem[];
  categories: Array<{ id: string; code: string; name: string }>;
  permissions: string[];
}) {
  const router = useRouter();
  const permSet = React.useMemo(() => new Set(permissions), [permissions]);

  const [selectedEstId, setSelectedEstId] = React.useState(estimates[0]?.id ?? "");
  const activeEstimate =
    estimates.find((e) => e.id === selectedEstId) ?? estimates[0];

  const [selectedVerId, setSelectedVerId] = React.useState(
    activeEstimate?.versions[0]?.id ?? ""
  );

  React.useEffect(() => {
    if (activeEstimate && !activeEstimate.versions.some((v) => v.id === selectedVerId)) {
      setSelectedVerId(activeEstimate.versions[0]?.id ?? "");
    }
  }, [activeEstimate, selectedVerId]);

  const activeVersion =
    activeEstimate?.versions.find((v) => v.id === selectedVerId) ??
    activeEstimate?.versions[0];

  // Create new estimate state
  const [showNewEst, setShowNewEst] = React.useState(estimates.length === 0);
  const [estTitle, setEstTitle] = React.useState("Site & Venue Cost Estimate");
  const [estCurrency, setEstCurrency] = React.useState("INR");
  const [estGstPercent, setEstGstPercent] = React.useState("18");
  const [estContingency, setEstContingency] = React.useState("0");

  // Add line item state
  const [lineCategoryId, setLineCategoryId] = React.useState(categories[0]?.id ?? "");
  const [lineDescription, setLineDescription] = React.useState("");
  const [lineQty, setLineQty] = React.useState("1");
  const [lineUnit, setLineUnit] = React.useState("lump sum");
  const [linePrice, setLinePrice] = React.useState("");
  const [lineVendor, setLineVendor] = React.useState("");
  const [lineStatus, setLineStatus] = React.useState<"ESTIMATED" | "CONFIRMED">("ESTIMATED");

  // Edit GST / Contingency / Additional charges state
  const [rateGst, setRateGst] = React.useState(activeVersion?.taxPercent ?? "18");
  const [rateContingency, setRateContingency] = React.useState(
    activeVersion?.contingencyPercent ?? "0"
  );
  const [rateAdditional, setRateAdditional] = React.useState(
    activeVersion?.additionalCharges ?? "0"
  );

  React.useEffect(() => {
    if (activeVersion) {
      setRateGst(activeVersion.taxPercent);
      setRateContingency(activeVersion.contingencyPercent);
      setRateAdditional(activeVersion.additionalCharges);
    }
  }, [activeVersion]);

  const [feedback, setFeedback] = React.useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );
  const [saving, setSaving] = React.useState(false);

  function applyPreset(preset: (typeof QUICK_ITEM_PRESETS)[number]) {
    const matchedCat =
      categories.find((c) => c.code === preset.categoryCode) ?? categories[0];
    if (matchedCat) setLineCategoryId(matchedCat.id);
    setLineDescription(preset.description);
    setLineUnit(preset.unit);
    setLineQty("1");
  }

  async function handleCreateEstimate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    const res = await createCostEstimateAction({
      surveyId,
      title: estTitle,
      currency: estCurrency,
      contingencyPercent: Number(estContingency || 0),
      taxPercent: Number(estGstPercent || 0),
      additionalCharges: 0,
    });
    setSaving(false);
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    setSelectedEstId(res.data.estimateId);
    setSelectedVerId(res.data.versionId);
    setShowNewEst(false);
    setFeedback({
      type: "ok",
      text: "Cost estimate created. You can now add Hall Rent, Parking, Audio/Video, Bio Toilets, and other items below.",
    });
    router.refresh();
  }

  async function handleAddLineItem(e: React.FormEvent) {
    e.preventDefault();
    if (!activeVersion) return;
    setSaving(true);
    setFeedback(null);
    const res = await upsertCostLineItemAction(
      {
        versionId: activeVersion.id,
        categoryId: lineCategoryId,
        description: lineDescription,
        quantity: Number(lineQty),
        unit: lineUnit,
        unitPrice: Number(linePrice),
        vendorName: lineVendor,
        costStatus: lineStatus,
      },
      surveyId
    );
    setSaving(false);
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    setLineDescription("");
    setLinePrice("");
    setLineVendor("");
    setFeedback({
      type: "ok",
      text: `Item added! Updated Grand Total (incl. GST): ${activeEstimate?.currency} ${res.data.grandTotal}`,
    });
    router.refresh();
  }

  async function handleDeleteLineItem(lineItemId: string) {
    if (!activeVersion) return;
    setFeedback(null);
    const res = await deleteCostLineItemAction(activeVersion.id, lineItemId, surveyId);
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    setFeedback({
      type: "ok",
      text: `Line item removed. Updated Grand Total: ${activeEstimate?.currency} ${res.data.grandTotal}`,
    });
    router.refresh();
  }

  async function handleSaveRates(e: React.FormEvent) {
    e.preventDefault();
    if (!activeVersion) return;
    setSaving(true);
    setFeedback(null);
    const res = await updateCostVersionRatesAction(
      {
        versionId: activeVersion.id,
        taxPercent: Number(rateGst || 0),
        contingencyPercent: Number(rateContingency || 0),
        additionalCharges: Number(rateAdditional || 0),
      },
      surveyId
    );
    setSaving(false);
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    setFeedback({
      type: "ok",
      text: `GST & charges updated. Grand Total: ${activeEstimate?.currency} ${res.data.grandTotal}`,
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

      {/* Header & Estimate Selector */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {estimates.map((est) => (
            <Button
              key={est.id}
              size="sm"
              variant={activeEstimate?.id === est.id ? "default" : "outline"}
              onClick={() => setSelectedEstId(est.id)}
            >
              {est.title} ({est.currency})
            </Button>
          ))}
        </div>
        {permSet.has("cost:create") && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowNewEst((v) => !v)}
          >
            <Plus className="h-3.5 w-3.5" />
            {showNewEst ? "Close" : "New Cost Estimate"}
          </Button>
        )}
      </div>

      {/* Create New Estimate Form */}
      {showNewEst && permSet.has("cost:create") && (
        <Card>
          <CardHeader>
            <CardTitle>Start Cost Estimation for This Survey</CardTitle>
            <CardDescription>
              Set the currency and default GST % (for example, 18% GST in India). You can change GST anytime while in Draft.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateEstimate} className="grid gap-3 md:grid-cols-5">
              <Input
                required
                className="md:col-span-2"
                placeholder="Estimate Title *"
                value={estTitle}
                onChange={(e) => setEstTitle(e.target.value)}
              />
              <select
                className="h-9 rounded-md border border-input bg-card px-2 text-sm"
                value={estCurrency}
                onChange={(e) => setEstCurrency(e.target.value)}
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="AED">AED</option>
                <option value="EUR">EUR (€)</option>
              </select>
              <Input
                type="number"
                step="any"
                min={0}
                max={100}
                placeholder="GST %"
                value={estGstPercent}
                onChange={(e) => setEstGstPercent(e.target.value)}
              />
              <Input
                type="number"
                step="any"
                min={0}
                max={100}
                placeholder="Contingency %"
                value={estContingency}
                onChange={(e) => setEstContingency(e.target.value)}
              />
              <div className="md:col-span-5">
                <Button type="submit" disabled={saving}>
                  {saving ? "Creating..." : "Create Cost Estimate"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Active Cost Estimate Workspace */}
      {activeEstimate && activeVersion && (
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>
                {activeEstimate.title} — v{activeVersion.versionNumber}
              </CardTitle>
              <CardDescription>
                All line totals, GST, and grand totals are calculated server-side with decimal precision.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                className="h-8 rounded-md border border-input bg-card px-2 text-xs"
                value={activeVersion.id}
                onChange={(e) => setSelectedVerId(e.target.value)}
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
                <>
                  <a
                    href={`/api/surveys/${surveyId}/cost-estimates/${activeVersion.id}/export?format=xlsx`}
                    className="inline-flex h-8 items-center gap-1 rounded-md border border-input bg-card px-2.5 text-xs font-medium hover:bg-accent"
                  >
                    <Download className="h-3.5 w-3.5" /> Excel
                  </a>
                  <a
                    href={`/api/surveys/${surveyId}/cost-estimates/${activeVersion.id}/export?format=pdf`}
                    className="inline-flex h-8 items-center gap-1 rounded-md border border-input bg-card px-2.5 text-xs font-medium hover:bg-accent"
                  >
                    <Download className="h-3.5 w-3.5" /> PDF
                  </a>
                </>
              )}
            </div>
          </CardHeader>

          <CardContent className="space-y-5">
            {/* Totals Banner */}
            <div className="grid gap-3 rounded-md bg-muted/50 p-3 text-sm sm:grid-cols-5">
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
                <div className="text-xs text-muted-foreground">Additional Charges</div>
                <div className="font-semibold">
                  {activeEstimate.currency} {activeVersion.additionalCharges}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">
                  GST / Tax ({activeVersion.taxPercent}%)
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

            {/* Quick Fill Presets + Add Cost Item Form (DRAFT only) */}
            {activeVersion.status === "DRAFT" && permSet.has("cost:edit") && (
              <div className="space-y-3 rounded-md border border-border p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-muted-foreground">
                    Quick Fill Item:
                  </span>
                  {QUICK_ITEM_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => applyPreset(preset)}
                      className="rounded-full border border-border bg-secondary/60 px-2.5 py-1 text-xs font-medium hover:bg-primary hover:text-primary-foreground transition-colors"
                    >
                      + {preset.label}
                    </button>
                  ))}
                </div>

                <form onSubmit={handleAddLineItem} className="grid gap-2 md:grid-cols-12">
                  <select
                    className="h-9 rounded-md border border-input bg-card px-2 text-xs md:col-span-3"
                    value={lineCategoryId}
                    onChange={(e) => setLineCategoryId(e.target.value)}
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
                    placeholder="Description (e.g. Hall Rent, Bio Toilets) *"
                    value={lineDescription}
                    onChange={(e) => setLineDescription(e.target.value)}
                  />
                  <Input
                    required
                    type="number"
                    step="any"
                    min="0.01"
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
                    min="0"
                    className="md:col-span-2"
                    placeholder={`Cost (${activeEstimate.currency}) *`}
                    value={linePrice}
                    onChange={(e) => setLinePrice(e.target.value)}
                  />
                  <select
                    className="h-9 rounded-md border border-input bg-card px-2 text-xs md:col-span-1"
                    value={lineStatus}
                    onChange={(e) =>
                      setLineStatus(e.target.value as "ESTIMATED" | "CONFIRMED")
                    }
                  >
                    <option value="ESTIMATED">Est.</option>
                    <option value="CONFIRMED">Conf.</option>
                  </select>
                  <Button type="submit" size="sm" disabled={saving} className="md:col-span-1">
                    Add
                  </Button>
                  <Input
                    className="md:col-span-4"
                    placeholder="Vendor / Supplier (optional)"
                    value={lineVendor}
                    onChange={(e) => setLineVendor(e.target.value)}
                  />
                </form>

                {/* Inline GST %, Contingency % & Additional Charges Editor */}
                <form
                  onSubmit={handleSaveRates}
                  className="flex flex-wrap items-end gap-3 border-t border-border pt-3"
                >
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-muted-foreground">
                      GST / Tax (%)
                    </label>
                    <Input
                      type="number"
                      step="any"
                      min={0}
                      max={100}
                      className="h-8 w-28 text-xs"
                      value={rateGst}
                      onChange={(e) => setRateGst(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-muted-foreground">
                      Contingency (%)
                    </label>
                    <Input
                      type="number"
                      step="any"
                      min={0}
                      max={100}
                      className="h-8 w-28 text-xs"
                      value={rateContingency}
                      onChange={(e) => setRateContingency(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-muted-foreground">
                      Additional Charges ({activeEstimate.currency})
                    </label>
                    <Input
                      type="number"
                      step="any"
                      min={0}
                      className="h-8 w-36 text-xs"
                      value={rateAdditional}
                      onChange={(e) => setRateAdditional(e.target.value)}
                    />
                  </div>
                  <Button type="submit" size="sm" variant="outline" disabled={saving}>
                    <Save className="h-3.5 w-3.5" /> Update GST & Charges
                  </Button>
                </form>
              </div>
            )}

            {/* Line Items Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border uppercase text-muted-foreground">
                    <th className="py-2 pr-3">Category</th>
                    <th className="py-2 pr-3">Description</th>
                    <th className="py-2 pr-3">Vendor</th>
                    <th className="py-2 pr-3">Qty / Unit</th>
                    <th className="py-2 pr-3">Unit Cost</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 text-right">Line Total</th>
                    {activeVersion.status === "DRAFT" && permSet.has("cost:edit") && (
                      <th className="py-2 pl-2 text-right">Remove</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {activeVersion.lineItems.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-6 text-center text-muted-foreground">
                        No cost items added yet. Click a quick-fill button above (Hall Rent, Parking, Audio / Video, Bio Toilets) or enter any custom item.
                      </td>
                    </tr>
                  ) : (
                    activeVersion.lineItems.map((li) => (
                      <tr key={li.id}>
                        <td className="py-2 pr-3 font-medium">{li.categoryName}</td>
                        <td className="py-2 pr-3">{li.description}</td>
                        <td className="py-2 pr-3 text-muted-foreground">
                          {li.vendorName ?? "—"}
                        </td>
                        <td className="py-2 pr-3">
                          {li.quantity} {li.unit}
                        </td>
                        <td className="py-2 pr-3 font-mono">{li.unitPrice}</td>
                        <td className="py-2 pr-3">
                          <Badge variant="outline">{li.costStatus}</Badge>
                        </td>
                        <td className="py-2 text-right font-mono font-semibold">
                          {activeEstimate.currency} {li.lineTotal}
                        </td>
                        {activeVersion.status === "DRAFT" && permSet.has("cost:edit") && (
                          <td className="py-2 pl-2 text-right">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleDeleteLineItem(li.id)}
                              title="Remove line item"
                            >
                              <Trash2 className="h-3.5 w-3.5 text-destructive" />
                            </Button>
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Workflow Actions */}
            <div className="flex flex-wrap gap-2 border-t border-border pt-3">
              {activeVersion.status === "DRAFT" && permSet.has("cost:edit") && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    const res = await submitCostVersionAction(activeVersion.id, surveyId);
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
                        const res = await reviewCostVersionAction(
                          { versionId: activeVersion.id, decision: "APPROVED" },
                          surveyId
                        );
                        if (!res.ok) setFeedback({ type: "err", text: res.error.message });
                        else {
                          setFeedback({ type: "ok", text: "Cost estimate approved and locked." });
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
                        const res = await reviewCostVersionAction(
                          {
                            versionId: activeVersion.id,
                            decision: "REJECTED",
                            reason: "Revision requested",
                          },
                          surveyId
                        );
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
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={async () => {
                    const res = await createCostVersionRevisionAction(activeVersion.id, surveyId);
                    if (!res.ok) setFeedback({ type: "err", text: res.error.message });
                    else {
                      setSelectedVerId(res.data.id);
                      setFeedback({
                        type: "ok",
                        text: `Created new revision v${res.data.versionNumber} (Draft).`,
                      });
                      router.refresh();
                    }
                  }}
                >
                  <CopyPlus className="h-3.5 w-3.5" /> Clone New Revision
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
