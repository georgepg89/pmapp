import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/authz/permissions";
import { listActivityLogs } from "@/modules/users/service";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTimeIST } from "@/lib/utils";

export default async function AdminAuditPage() {
  const actor = await requireSession();
  if (!hasPermission(actor, "audit:view")) {
    redirect("/");
  }

  const logs = await listActivityLogs(actor, { limit: 100 });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Centralized Activity Log</h1>
        <p className="text-sm text-muted-foreground">
          Append-only audit trail recording authentication, administrative, and confidential actions.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Audit Events ({logs.length})</CardTitle>
          <CardDescription>
            Secrets, password hashes, and session tokens are automatically redacted.
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border uppercase text-muted-foreground">
                <th className="py-2 pr-4">Timestamp (IST)</th>
                <th className="py-2 pr-4">Actor</th>
                <th className="py-2 pr-4">Action</th>
                <th className="py-2 pr-4">Entity</th>
                <th className="py-2 pr-4">IP Address</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-muted/40">
                  <td className="py-2.5 pr-4 font-mono text-muted-foreground">
                    {formatDateTimeIST(log.createdAt)}
                  </td>
                  <td className="py-2.5 pr-4">
                    {log.user ? `${log.user.fullName} (${log.user.loginId})` : "System / Anonymous"}
                  </td>
                  <td className="py-2.5 pr-4">
                    <Badge variant="outline">{log.action}</Badge>
                  </td>
                  <td className="py-2.5 pr-4 font-mono">
                    {log.entityType}
                    {log.entityId ? `:${log.entityId.slice(0, 8)}` : ""}
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-muted-foreground">
                    {log.ipAddress ?? "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
