import { requireSession } from "@/lib/auth/session";
import {
  getOrCreateNotificationPreference,
  listUserNotifications,
} from "@/modules/notifications/service";
import { NotificationsClient } from "./notifications-client";

export default async function NotificationsPage() {
  const actor = await requireSession();
  const [notifications, pref] = await Promise.all([
    listUserNotifications(actor),
    getOrCreateNotificationPreference(actor),
  ]);

  return (
    <NotificationsClient
      notifications={notifications.map((n) => ({
        id: n.id,
        type: n.type,
        title: n.title,
        message: n.message,
        actionUrl: n.actionUrl,
        isRead: n.isRead,
        createdAt: n.createdAt.toISOString(),
      }))}
      preference={{
        inAppEnabled: pref.inAppEnabled,
        emailEnabled: pref.emailEnabled,
        dueSoonDaysBefore: pref.dueSoonDaysBefore,
        staleTaskDays: pref.staleTaskDays,
        digestEnabled: pref.digestEnabled,
      }}
    />
  );
}
