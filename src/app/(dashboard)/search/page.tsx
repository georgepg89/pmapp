import Link from "next/link";
import { requireSession } from "@/lib/auth/session";
import { executeGlobalSearch } from "@/modules/search/service";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default async function GlobalSearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const actor = await requireSession();
  const { q = "" } = await searchParams;
  const results = await executeGlobalSearch(actor, { query: q });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Global Search</h1>
        <p className="text-sm text-muted-foreground">
          Showing permission-filtered results for <span className="font-medium text-foreground">&ldquo;{q}&rdquo;</span>
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Surveys ({results.surveys.length})</CardTitle>
            <CardDescription>Matching location surveys</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {results.surveys.length === 0 ? (
              <p className="text-xs text-muted-foreground">No matching surveys.</p>
            ) : (
              results.surveys.map((s) => (
                <div key={s.id} className="flex items-center justify-between border-b py-1.5 last:border-0">
                  <Link href={`/surveys/${s.id}`} className="font-medium text-primary hover:underline">
                    {s.referenceNo} — {s.title}
                  </Link>
                  <Badge variant="outline">{s.confidentiality}</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Tasks ({results.tasks.length})</CardTitle>
            <CardDescription>Matching tasks</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {results.tasks.length === 0 ? (
              <p className="text-xs text-muted-foreground">No matching tasks.</p>
            ) : (
              results.tasks.map((t) => (
                <div key={t.id} className="flex items-center justify-between border-b py-1.5 last:border-0">
                  <Link href={`/tasks/${t.id}`} className="font-medium text-primary hover:underline">
                    {t.referenceNo} — {t.title}
                  </Link>
                  <Badge variant="outline">{t.status}</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Cost Estimates ({results.costs.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {results.costs.length === 0 ? (
              <p className="text-xs text-muted-foreground">No matching cost estimates.</p>
            ) : (
              results.costs.map((c) => (
                <div key={c.id} className="flex items-center justify-between border-b py-1.5 last:border-0">
                  <Link href="/costs" className="font-medium text-primary hover:underline">
                    {c.title} ({c.surveyRef})
                  </Link>
                  <Badge variant="outline">{c.currency}</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Negotiations & Findings ({results.negotiations.length + results.findings.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {results.negotiations.map((n) => (
              <div key={n.id} className="flex items-center justify-between border-b py-1.5">
                <Link href="/negotiations" className="font-medium text-primary hover:underline">
                  {n.subject} ({n.threadTitle})
                </Link>
                <Badge variant="outline">{n.stage}</Badge>
              </div>
            ))}
            {results.findings.map((f) => (
              <div key={f.id} className="flex items-center justify-between border-b py-1.5 last:border-0">
                <Link href={`/surveys/${f.surveyId}`} className="font-medium text-primary hover:underline">
                  {f.title}
                </Link>
                <Badge variant="secondary">{f.category}</Badge>
              </div>
            ))}
            {results.negotiations.length === 0 && results.findings.length === 0 && (
              <p className="text-xs text-muted-foreground">No matching negotiations or findings.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
