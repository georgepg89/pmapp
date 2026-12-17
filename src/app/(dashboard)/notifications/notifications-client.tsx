"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
  updateNotificationPreferenceAction,
} from "@/modules/notifications/actions";
import { MobilePushControl } from "@/components/notifications/mobile-push-card";
import { formatDateTimeIST } from "@/lib/utils";

export function NotificationsClient({
  notifications,
  preference,
}: {
  notifications: Array<{
    id: string;
    type: string;
    title: string;
    message: string;
    actionUrl: string | null;
    isRead: boolean;
    createdAt: string;
  }>;
  preference: {
    inAppEnabled: boolean;
    emailEnabled: boolean;
    dueSoonDaysBefore: number;
    staleTaskDays: number;
    digestEnabled: boolean;
  };
}) {
  const router = useRouter();
  const [inAppEnabled, setInAppEnabled] = React.useState(preference.inAppEnabled);
  const [emailEnabled, setEmailEnabled] = React.useState(preference.emailEnabled);
  const [dueSoonDaysBefore, setDueSoonDaysBefore] = React.useState(
    String(preference.dueSoonDaysBefore)
  );
  const [staleTaskDays, setStaleTaskDays] = React.useState(
    String(preference.staleTaskDays)
  );
  const [digestEnabled, setDigestEnabled] = React.useState(preference.digestEnabled);
  const [feedback, setFeedback] = React.useState<string | null>(null);

  async function handleSavePrefs(e: React.FormEvent) {
    e.preventDefault();
    const res = await updateNotificationPreferenceAction({
      inAppEnabled,
      emailEnabled,
      dueSoonDaysBefore: Number(dueSoonDaysBefore),
      staleTaskDays: Number(staleTaskDays),
      digestEnabled,
    });
    if (res.ok) {
      setFeedback("Notification preferences saved.");
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Notifications & Reminders</h1>
          <p className="text-sm text-muted-foreground">
            Automated follow-ups for deadlines, stale tasks, and pending approvals. Confidential details are never leaked in email previews.
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={async () => {
            await markAllNotificationsReadAction();
            router.refresh();
          }}
        >
          <CheckCheck className="h-4 w-4" /> Mark All Read
        </Button>
      </div>

      <MobilePushControl variant="card" />

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card>
          <CardHeader>
            <CardTitle>Inbox ({notifications.length})</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border">
            {notifications.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                You are all caught up.
              </p>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`flex items-start justify-between gap-3 py-3 ${
                    n.isRead ? "opacity-70" : ""
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">{n.title}</span>
                      {!n.isRead && <Badge>New</Badge>}
                    </div>
                    <p className="text-xs text-muted-foreground">{n.message}</p>
                    <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
                      <span>{formatDateTimeIST(n.createdAt)}</span>
                      {n.actionUrl && (
                        <Link href={n.actionUrl} className="text-primary hover:underline">
                          View item →
                        </Link>
                      )}
                    </div>
                  </div>
                  {!n.isRead && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={async () => {
                        await markNotificationReadAction(n.id);
                        router.refresh();
                      }}
                    >
                      Mark Read
                    </Button>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Reminder Preferences</CardTitle>
            <CardDescription>Configure in-app and email alert thresholds.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSavePrefs} className="space-y-3 text-sm">
              {feedback && (
                <div className="rounded-md border border-emerald-200 bg-emerald-50 p-2 text-xs text-emerald-800">
                  {feedback}
                </div>
              )}
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={inAppEnabled}
                  onChange={(e) => setInAppEnabled(e.target.checked)}
                />
                In-App Notifications
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={emailEnabled}
                  onChange={(e) => setEmailEnabled(e.target.checked)}
                />
                Email Notifications (Redacted for Confidential)
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={digestEnabled}
                  onChange={(e) => setDigestEnabled(e.target.checked)}
                />
                Weekly Summary Digest
              </label>
              <div className="space-y-1">
                <label className="text-xs font-medium">Due Soon Alert (days before)</label>
                <Input
                  type="number"
                  min={1}
                  max={30}
                  value={dueSoonDaysBefore}
                  onChange={(e) => setDueSoonDaysBefore(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Stale Task Threshold (days)</label>
                <Input
                  type="number"
                  min={1}
                  max={60}
                  value={staleTaskDays}
                  onChange={(e) => setStaleTaskDays(e.target.value)}
                />
              </div>
              <Button type="submit" size="sm" className="w-full">
                Save Preferences
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
