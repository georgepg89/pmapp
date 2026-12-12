export default function DashboardLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="space-y-2">
        <div className="h-7 w-64 rounded-md bg-muted" />
        <div className="h-4 w-96 max-w-full rounded-md bg-muted" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-28 rounded-lg border border-border bg-card p-5"
          >
            <div className="h-3 w-24 rounded bg-muted" />
            <div className="mt-3 h-7 w-16 rounded bg-muted" />
          </div>
        ))}
      </div>

      <div className="h-72 rounded-lg border border-border bg-card p-5">
        <div className="h-4 w-48 rounded bg-muted" />
        <div className="mt-4 space-y-3">
          <div className="h-8 w-full rounded bg-muted/70" />
          <div className="h-8 w-full rounded bg-muted/70" />
          <div className="h-8 w-full rounded bg-muted/70" />
        </div>
      </div>
    </div>
  );
}
