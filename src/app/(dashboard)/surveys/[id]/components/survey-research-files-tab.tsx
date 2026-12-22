"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Camera, Download, ExternalLink, Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { addResearchFindingAction } from "@/modules/surveys/actions";
import { compressImageIfNeeded } from "@/lib/client-image-compress";

export interface ResearchFindingRow {
  id: string;
  title: string;
  description: string;
  source: string | null;
  referenceUrl: string | null;
  category: string;
  confidentiality: string;
  authorName: string;
  createdAt: string;
}

export interface AttachmentRow {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  versionNumber: number;
  confidentiality: string;
  uploadedByName: string;
  createdAt: string;
}

export function SurveyResearchTab({
  surveyId,
  findings,
  canCreate,
}: {
  surveyId: string;
  findings: ResearchFindingRow[];
  canCreate: boolean;
}) {
  const router = useRouter();
  const [title, setTitle] = React.useState("");
  const [category, setCategory] = React.useState("Market & Zoning");
  const [source, setSource] = React.useState("");
  const [referenceUrl, setReferenceUrl] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [confidentiality, setConfidentiality] = React.useState("INTERNAL");
  const [feedback, setFeedback] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    const res = await addResearchFindingAction({
      surveyId,
      title,
      category,
      source,
      referenceUrl,
      description,
      confidentiality,
    });
    setSaving(false);
    if (!res.ok) {
      setFeedback(res.error.message);
      return;
    }
    setTitle("");
    setSource("");
    setReferenceUrl("");
    setDescription("");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {canCreate && (
        <Card>
          <CardHeader>
            <CardTitle>Add Research & Reference Finding</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="grid gap-3 md:grid-cols-2">
              {feedback && (
                <div className="rounded-md border border-red-200 bg-red-50 p-2 text-xs text-red-700 md:col-span-2">
                  {feedback}
                </div>
              )}
              <Input
                required
                placeholder="Finding Title *"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
              <Input
                required
                placeholder="Category *"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              />
              <Input
                placeholder="Source (e.g. Municipal Zoning Portal)"
                value={source}
                onChange={(e) => setSource(e.target.value)}
              />
              <Input
                placeholder="Reference URL (https://...)"
                value={referenceUrl}
                onChange={(e) => setReferenceUrl(e.target.value)}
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
              <textarea
                required
                rows={3}
                className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm md:col-span-2"
                placeholder="Detailed finding notes..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
              <div className="md:col-span-2">
                <Button type="submit" disabled={saving}>
                  {saving ? "Saving..." : "Add Finding"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="space-y-3">
        {findings.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              No authorized research findings recorded yet.
            </CardContent>
          </Card>
        ) : (
          findings.map((f) => (
            <Card key={f.id}>
              <CardContent className="space-y-2 pt-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-medium text-sm">{f.title}</div>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary">{f.category}</Badge>
                    <Badge variant="outline">{f.confidentiality}</Badge>
                  </div>
                </div>
                <p className="text-sm whitespace-pre-wrap">{f.description}</p>
                <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                  <span>
                    {f.authorName} • {f.createdAt.slice(0, 10)}
                  </span>
                  {f.source && <span>Source: {f.source}</span>}
                  {f.referenceUrl && (
                    <a
                      href={f.referenceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-primary hover:underline"
                    >
                      Reference Link <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}

export function SurveyAttachmentsTab({
  surveyId,
  attachments,
  canUpload,
  canDownload,
}: {
  surveyId: string;
  attachments: AttachmentRow[];
  canUpload: boolean;
  canDownload: boolean;
}) {
  const router = useRouter();
  const [file, setFile] = React.useState<File | null>(null);
  const [confidentiality, setConfidentiality] = React.useState("INTERNAL");
  const [feedback, setFeedback] = React.useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );
  const [uploading, setUploading] = React.useState(false);

  async function uploadSingleFile(rawFile: File) {
    setUploading(true);
    setFeedback(null);

    const prepared = await compressImageIfNeeded(rawFile);
    const formData = new FormData();
    formData.append("file", prepared);
    formData.append("entityType", "SURVEY");
    formData.append("entityId", surveyId);
    formData.append("surveyId", surveyId);
    formData.append("confidentiality", confidentiality);

    const res = await fetch("/api/attachments/upload", {
      method: "POST",
      body: formData,
    });
    const payload = (await res.json()) as {
      ok: boolean;
      error?: { message: string };
    };

    setUploading(false);
    if (!res.ok || !payload.ok) {
      setFeedback({ type: "err", text: payload.error?.message ?? "Upload failed." });
      return;
    }

    setFile(null);
    setFeedback({ type: "ok", text: "Photo / document uploaded securely to private storage." });
    router.refresh();
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    await uploadSingleFile(file);
  }

  return (
    <div className="space-y-6">
      {canUpload && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Upload Photo, Business Card or Document</CardTitle>
                <CardDescription>
                  Tap Take Photo on mobile to use your camera, or choose PDF, DOCX, XLSX, JPEG, or PNG files.
                </CardDescription>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white shadow-sm hover:bg-emerald-700">
                <Camera className="h-3.5 w-3.5" />
                {uploading ? "Uploading..." : "Take Photo"}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  disabled={uploading}
                  className="hidden"
                  onChange={(e) => {
                    const picked = e.target.files?.[0];
                    if (picked) void uploadSingleFile(picked);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUpload} className="flex flex-wrap items-center gap-3">
              {feedback && (
                <div
                  className={`w-full rounded-md border p-2.5 text-xs ${
                    feedback.type === "ok"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-red-200 bg-red-50 text-red-700"
                  }`}
                >
                  {feedback.text}
                </div>
              )}
              <Input
                type="file"
                accept=".pdf,.docx,.xlsx,.jpg,.jpeg,.png"
                className="max-w-sm"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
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
              <Button type="submit" disabled={!file || uploading}>
                <Upload className="h-4 w-4" />
                {uploading ? "Uploading..." : "Upload File"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Documents & Attachments ({attachments.length})</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-border text-sm">
          {attachments.length === 0 ? (
            <p className="py-4 text-center text-muted-foreground">No authorized attachments.</p>
          ) : (
            attachments.map((att) => (
              <div key={att.id} className="flex items-center justify-between py-3">
                <div>
                  <div className="font-medium">
                    {att.fileName}{" "}
                    <span className="text-xs text-muted-foreground">v{att.versionNumber}</span>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {Math.max(1, Math.round(att.sizeBytes / 1024))} KB • Uploaded by{" "}
                    {att.uploadedByName} on {att.createdAt.slice(0, 10)}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{att.confidentiality}</Badge>
                  {canDownload && (
                    <a
                      href={`/api/attachments/${att.id}/download`}
                      className="inline-flex items-center gap-1 rounded-md border border-input bg-card px-3 py-1.5 text-xs font-medium hover:bg-accent"
                    >
                      <Download className="h-3.5 w-3.5" /> Download
                    </a>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
