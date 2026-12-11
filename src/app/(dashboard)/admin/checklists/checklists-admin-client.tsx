"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { createChecklistTemplateAction } from "@/modules/checklists/actions";

const RESPONSE_TYPES = [
  "YES_NO",
  "PASS_FAIL",
  "SATISFACTORY_UNSATISFACTORY",
  "NUMERIC",
  "TEXT",
  "DROPDOWN",
  "DATE",
  "NOT_APPLICABLE",
] as const;

interface DraftItem {
  name: string;
  description: string;
  category: string;
  responseType: (typeof RESPONSE_TYPES)[number];
  optionsText: string;
  isMandatory: boolean;
}

export function ChecklistsAdminClient({
  templates,
}: {
  templates: Array<{
    id: string;
    name: string;
    description: string | null;
    category: string;
    version: number;
    items: Array<{
      id: string;
      name: string;
      category: string;
      responseType: string;
      isMandatory: boolean;
    }>;
  }>;
}) {
  const router = useRouter();
  const [name, setName] = React.useState("");
  const [category, setCategory] = React.useState("Site Inspection");
  const [description, setDescription] = React.useState("");
  const [items, setItems] = React.useState<DraftItem[]>([
    {
      name: "",
      description: "",
      category: "Utilities & Access",
      responseType: "YES_NO",
      optionsText: "",
      isMandatory: true,
    },
  ]);
  const [feedback, setFeedback] = React.useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );
  const [saving, setSaving] = React.useState(false);

  function addRow() {
    setItems((prev) => [
      ...prev,
      {
        name: "",
        description: "",
        category: "General",
        responseType: "PASS_FAIL",
        optionsText: "",
        isMandatory: false,
      },
    ]);
  }

  function removeRow(index: number) {
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  function updateRow(index: number, patch: Partial<DraftItem>) {
    setItems((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    const res = await createChecklistTemplateAction({
      name,
      category,
      description,
      items: items.map((item, idx) => ({
        sortOrder: idx + 1,
        name: item.name,
        description: item.description,
        category: item.category,
        responseType: item.responseType,
        options:
          item.responseType === "DROPDOWN"
            ? item.optionsText
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean)
            : undefined,
        isMandatory: item.isMandatory,
      })),
    });

    setSaving(false);
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }

    setFeedback({ type: "ok", text: `Checklist template "${name}" created.` });
    setName("");
    setDescription("");
    setItems([
      {
        name: "",
        description: "",
        category: "Utilities & Access",
        responseType: "YES_NO",
        optionsText: "",
        isMandatory: true,
      },
    ]);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Inspection Checklist Templates</h1>
        <p className="text-sm text-muted-foreground">
          Configure reusable inspection templates that teams can apply to location surveys.
        </p>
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

      <Card>
        <CardHeader>
          <CardTitle>Create Reusable Template</CardTitle>
          <CardDescription>
            Supports Yes/No, Pass/Fail, Satisfactory/Unsatisfactory, Numeric, Text, Dropdown, Date, and N/A.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-3 md:grid-cols-3">
              <Input
                required
                placeholder="Template Name (e.g. Warehouse Site Audit)"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <Input
                required
                placeholder="Template Category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              />
              <Input
                placeholder="Description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-medium">Checklist Items ({items.length})</h4>
                <Button type="button" size="sm" variant="outline" onClick={addRow}>
                  <Plus className="h-3.5 w-3.5" /> Add Item
                </Button>
              </div>

              {items.map((item, idx) => (
                <div
                  key={idx}
                  className="grid gap-2 rounded-md border border-border p-3 md:grid-cols-12"
                >
                  <Input
                    required
                    className="md:col-span-4"
                    placeholder="Checklist question / item name"
                    value={item.name}
                    onChange={(e) => updateRow(idx, { name: e.target.value })}
                  />
                  <Input
                    required
                    className="md:col-span-2"
                    placeholder="Category"
                    value={item.category}
                    onChange={(e) => updateRow(idx, { category: e.target.value })}
                  />
                  <select
                    className="h-9 rounded-md border border-input bg-card px-2 text-xs md:col-span-3"
                    value={item.responseType}
                    onChange={(e) =>
                      updateRow(idx, {
                        responseType: e.target.value as DraftItem["responseType"],
                      })
                    }
                  >
                    {RESPONSE_TYPES.map((rt) => (
                      <option key={rt} value={rt}>
                        {rt}
                      </option>
                    ))}
                  </select>
                  <label className="flex items-center gap-1.5 text-xs md:col-span-2">
                    <input
                      type="checkbox"
                      checked={item.isMandatory}
                      onChange={(e) => updateRow(idx, { isMandatory: e.target.checked })}
                    />
                    Mandatory
                  </label>
                  <div className="flex justify-end md:col-span-1">
                    {items.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removeRow(idx)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    )}
                  </div>
                  {item.responseType === "DROPDOWN" && (
                    <Input
                      required
                      className="md:col-span-12"
                      placeholder="Comma-separated dropdown options (e.g. Excellent, Adequate, Poor)"
                      value={item.optionsText}
                      onChange={(e) => updateRow(idx, { optionsText: e.target.value })}
                    />
                  )}
                </div>
              ))}
            </div>

            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Create Checklist Template"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {templates.map((t) => (
          <Card key={t.id}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>{t.name}</CardTitle>
                <Badge variant="outline">v{t.version}</Badge>
              </div>
              <CardDescription>
                {t.category} • {t.items.length} items
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-1.5 text-xs">
              {t.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between border-b border-border py-1 last:border-0"
                >
                  <span>
                    {item.name} {item.isMandatory && <span className="text-red-600">*</span>}
                  </span>
                  <Badge variant="secondary">{item.responseType}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
