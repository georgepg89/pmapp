"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  AlertCircle,
  Bell,
  Building2,
  Calculator,
  CalendarClock,
  Check,
  CheckCheck,
  CheckSquare,
  Compass,
  FileBarChart2,
  Handshake,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  UserCheck,
  UserCircle,
  Users,
  X,
} from "lucide-react";
import { cn, formatDateTimeIST, formatRoleLabel } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { logoutAction } from "@/modules/users/actions";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/modules/notifications/actions";
import { MobilePushControl } from "@/components/notifications/mobile-push-card";

export interface ShellNotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  actionUrl: string | null;
  createdAt: string;
}

function playNotificationChime() {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    // Pleasant two-tone chime (C6 -> E6)
    const tones = [
      { freq: 1046.5, start: 0, duration: 0.14 },
      { freq: 1318.5, start: 0.14, duration: 0.22 },
    ];
    for (const t of tones) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(t.freq, now + t.start);
      gain.gain.setValueAtTime(0.001, now + t.start);
      gain.gain.exponentialRampToValueAtTime(0.22, now + t.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + t.start + t.duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + t.start);
      osc.stop(now + t.start + t.duration + 0.02);
    }
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 600);
  } catch {
    // Ignore autoplay restrictions before first user gesture
  }
}

export interface ShellUserProps {
  userId: string;
  loginId: string;
  fullName: string;
  jobTitle: string | null;
  roles: string[];
  permissions: string[];
  mustChangePassword: boolean;
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  requiredPermission?: string;
}

const PRIMARY_NAV: NavItem[] = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard },
  { label: "Venues & Surveys", href: "/surveys", icon: MapPin, requiredPermission: "survey:view" },
  { label: "Hotels & Stays", href: "/hotels", icon: Building2, requiredPermission: "survey:view" },
  { label: "Activities & Tours", href: "/activities", icon: Compass, requiredPermission: "survey:view" },
  { label: "Cost Estimator", href: "/costs", icon: Calculator, requiredPermission: "cost:view" },
  { label: "Negotiations", href: "/negotiations", icon: Handshake, requiredPermission: "negotiation:view" },
  { label: "My Tasks", href: "/my-tasks", icon: UserCheck, requiredPermission: "task:view" },
  { label: "All Tasks", href: "/tasks", icon: CheckSquare, requiredPermission: "task:view" },
  { label: "Work Schedule", href: "/schedule", icon: CalendarClock },
  { label: "Timeline", href: "/timeline", icon: CalendarClock, requiredPermission: "survey:view" },
  { label: "Team Activity", href: "/activity", icon: Activity, requiredPermission: "survey:view" },
  { label: "Reports", href: "/reports", icon: FileBarChart2, requiredPermission: "report:view" },
];

const ADMIN_NAV: NavItem[] = [
  { label: "Team Management", href: "/admin/users", icon: Users, requiredPermission: "users:view" },
  { label: "Roles & Permissions", href: "/admin/roles", icon: ShieldCheck, requiredPermission: "permissions:manage" },
  { label: "Activity Log", href: "/admin/audit", icon: Activity, requiredPermission: "audit:view" },
  { label: "Settings", href: "/admin/settings", icon: Settings, requiredPermission: "config:manage" },
];

export function AppShell({
  user,
  initialUnreadCount = 0,
  initialNotifications = [],
  children,
}: {
  user: ShellUserProps;
  initialUnreadCount?: number;
  initialNotifications?: ShellNotificationItem[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [searchTerm, setSearchTerm] = React.useState("");
  const [loggingOut, setLoggingOut] = React.useState(false);

  const [bellOpen, setBellOpen] = React.useState(false);
  const [unreadCount, setUnreadCount] = React.useState(initialUnreadCount);
  const [notifications, setNotifications] =
    React.useState<ShellNotificationItem[]>(initialNotifications);
  const [liveToast, setLiveToast] = React.useState<{
    title: string;
    message: string;
    actionUrl: string | null;
  } | null>(null);
  const bellRef = React.useRef<HTMLDivElement | null>(null);
  const seenIdsRef = React.useRef<Set<string>>(
    new Set(initialNotifications.map((n) => n.id))
  );

  React.useEffect(() => {
    setUnreadCount(initialUnreadCount);
    setNotifications(initialNotifications);
    for (const n of initialNotifications) {
      seenIdsRef.current.add(n.id);
    }
  }, [initialUnreadCount, initialNotifications]);

  // Keep the phone / desktop Home Screen app shortcut badge synced with unread count
  React.useEffect(() => {
    if (typeof navigator === "undefined") return;
    if (unreadCount > 0 && typeof navigator.setAppBadge === "function") {
      navigator.setAppBadge(unreadCount).catch(() => {});
    } else if (unreadCount === 0 && typeof navigator.clearAppBadge === "function") {
      navigator.clearAppBadge().catch(() => {});
    }
  }, [unreadCount]);

  // If this phone already granted push notifications, keep its subscription bound to the current signed-in user
  React.useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .getRegistration("/sw.js")
      .then((reg) => reg?.pushManager?.getSubscription())
      .then((sub) => {
        if (!sub) return;
        const subJson = sub.toJSON();
        if (!subJson.endpoint || !subJson.keys?.p256dh || !subJson.keys?.auth) return;
        return fetch("/api/push/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            endpoint: subJson.endpoint,
            keys: { p256dh: subJson.keys.p256dh, auth: subJson.keys.auth },
          }),
        });
      })
      .catch(() => {});
  }, [user.userId]);

  // Listen for push broadcasts from Service Worker so open tabs chime and pop up immediately
  React.useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    function handleSwMessage(event: MessageEvent) {
      const data = event.data as
        | {
            type?: string;
            payload?: { title?: string; body?: string; url?: string; badgeCount?: number };
          }
        | undefined;
      if (data?.type !== "PROJECT_KOCHI_PUSH" || !data.payload) return;
      playNotificationChime();
      setLiveToast({
        title: data.payload.title || "Project Kochi Alert",
        message: data.payload.body || "You have a new notification.",
        actionUrl: data.payload.url || "/notifications",
      });
      if (typeof data.payload.badgeCount === "number") {
        setUnreadCount(data.payload.badgeCount);
      }
    }
    navigator.serviceWorker.addEventListener("message", handleSwMessage);
    return () => navigator.serviceWorker.removeEventListener("message", handleSwMessage);
  }, []);

  // Auto-dismiss floating toast after 8 seconds
  React.useEffect(() => {
    if (!liveToast) return;
    const t = window.setTimeout(() => setLiveToast(null), 8000);
    return () => window.clearTimeout(t);
  }, [liveToast]);

  // Poll for new unread alerts every 20s so assigned users & ICC/ICCA get instant chime + pop-up
  React.useEffect(() => {
    let cancelled = false;

    async function refreshUnread() {
      try {
        const res = await fetch("/api/notifications/unread", {
          cache: "no-store",
        });
        if (!res.ok) return;
        const json = (await res.json()) as {
          ok: boolean;
          data?: { unreadCount: number; items: ShellNotificationItem[] };
        };
        if (!cancelled && json.ok && json.data) {
          const incoming = json.data.items;
          const brandNew = incoming.find((item) => !seenIdsRef.current.has(item.id));
          for (const item of incoming) {
            seenIdsRef.current.add(item.id);
          }
          if (brandNew) {
            playNotificationChime();
            setLiveToast({
              title: brandNew.title,
              message: brandNew.message,
              actionUrl: brandNew.actionUrl,
            });
          }
          setUnreadCount(json.data.unreadCount);
          setNotifications(incoming);
        }
      } catch {
        // Ignore transient network errors during background polling
      }
    }

    const timer = window.setInterval(refreshUnread, 20000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  // Close dropdown on outside click
  React.useEffect(() => {
    if (!bellOpen) return;
    function handleOutsideClick(e: MouseEvent) {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) {
        setBellOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [bellOpen]);

  async function handleNotificationClick(item: ShellNotificationItem) {
    setBellOpen(false);
    setNotifications((prev) => prev.filter((n) => n.id !== item.id));
    setUnreadCount((c) => Math.max(0, c - 1));
    await markNotificationReadAction(item.id);
    if (item.actionUrl) {
      router.push(item.actionUrl);
    }
    router.refresh();
  }

  async function handleMarkAllRead() {
    setNotifications([]);
    setUnreadCount(0);
    await markAllNotificationsReadAction();
    router.refresh();
  }

  const permSet = React.useMemo(() => new Set(user.permissions), [user.permissions]);

  const filterNav = (items: NavItem[]) =>
    items.filter((item) => !item.requiredPermission || permSet.has(item.requiredPermission));

  const visiblePrimary = filterNav(PRIMARY_NAV);
  const visibleAdmin = filterNav(ADMIN_NAV);

  async function handleLogout() {
    setLoggingOut(true);
    await logoutAction();
    router.push("/login");
    router.refresh();
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!searchTerm.trim()) return;
    router.push(`/search?q=${encodeURIComponent(searchTerm.trim())}`);
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-slate-900 text-slate-100">
      <div className="flex h-14 items-center justify-between border-b border-slate-800 px-4">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-600 text-xs font-bold text-white">
            PK
          </div>
          <span>Project Kochi</span>
        </Link>
        <button
          type="button"
          className="rounded-md p-1 text-slate-400 hover:text-white lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
        <div className="space-y-1">
          <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Operations
          </p>
          {visiblePrimary.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-blue-600 text-white"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>

        {visibleAdmin.length > 0 && (
          <div className="space-y-1">
            <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Administration
            </p>
            {visibleAdmin.map((item) => {
              const Icon = item.icon;
              const active = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                    active
                      ? "bg-blue-600 text-white"
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        )}
      </nav>

      <div className="border-t border-slate-800 p-3 text-xs text-slate-400">
        <div className="truncate font-medium text-slate-200">{user.fullName}</div>
        <div className="truncate">ID: {user.loginId}</div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[80vw]">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-border bg-card px-4 lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="rounded-md p-1.5 text-muted-foreground hover:bg-accent lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <form onSubmit={handleSearchSubmit} className="relative hidden w-72 sm:block md:w-80">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search surveys, tasks, negotiations..."
                className="pl-8"
              />
            </form>
          </div>

          <div className="flex items-center gap-3">
            <Badge variant="outline" className="hidden sm:inline-flex">
              {formatRoleLabel(user.roles[0] ?? "MEMBER")}
            </Badge>

            <div ref={bellRef} className="relative">
              <button
                type="button"
                onClick={() => setBellOpen((o) => !o)}
                className="relative rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-foreground"
                title={
                  unreadCount > 0
                    ? `${unreadCount} unread notification${unreadCount === 1 ? "" : "s"}`
                    : "Notifications"
                }
                aria-label="Open notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-none text-white">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div className="absolute right-0 z-50 mt-2 w-80 overflow-hidden rounded-lg border border-border bg-card shadow-lg sm:w-96">
                  <div className="flex items-center justify-between border-b border-border px-3.5 py-2.5">
                    <div className="text-xs font-semibold">
                      Alerts &amp; Notifications{" "}
                      {unreadCount > 0 && (
                        <span className="ml-1 rounded-full bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-700">
                          {unreadCount} new
                        </span>
                      )}
                    </div>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                      >
                        <CheckCheck className="h-3 w-3" /> Mark all read
                      </button>
                    )}
                  </div>

                  <div className="max-h-96 divide-y divide-border overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="px-4 py-6 text-center text-xs text-muted-foreground">
                        You are all caught up — no unread alerts.
                      </div>
                    ) : (
                      notifications.map((n) => {
                        const isQueryAlert = n.type === "TASK_QUERY_ALERT";
                        const isNewTask = n.type === "TASK_ASSIGNED";
                        return (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => handleNotificationClick(n)}
                            className={cn(
                              "flex w-full flex-col gap-1 px-3.5 py-2.5 text-left transition-colors hover:bg-accent/60",
                              isQueryAlert && "bg-amber-50/70 hover:bg-amber-50"
                            )}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-foreground">
                                {isQueryAlert && (
                                  <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                                )}
                                <span className="line-clamp-1">{n.title}</span>
                              </span>
                              {isQueryAlert ? (
                                <Badge variant="warning" className="shrink-0 text-[10px]">
                                  Query Alert
                                </Badge>
                              ) : isNewTask ? (
                                <Badge variant="default" className="shrink-0 text-[10px]">
                                  New Task
                                </Badge>
                              ) : (
                                <Check className="h-3 w-3 shrink-0 text-muted-foreground" />
                              )}
                            </div>
                            <p className="line-clamp-2 text-xs text-muted-foreground">
                              {n.message}
                            </p>
                            <span className="font-mono text-[10px] text-muted-foreground">
                              {formatDateTimeIST(n.createdAt)}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>

                  <MobilePushControl variant="compact" />

                  <div className="border-t border-border bg-muted/30 px-3.5 py-2 text-center">
                    <Link
                      href="/notifications"
                      onClick={() => setBellOpen(false)}
                      className="text-xs font-medium text-primary hover:underline"
                    >
                      View all notifications &amp; preferences →
                    </Link>
                  </div>
                </div>
              )}
            </div>

            <Link
              href="/profile"
              className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent"
            >
              <UserCircle className="h-4 w-4 text-muted-foreground" />
              <span className="hidden font-medium md:inline">{user.fullName}</span>
            </Link>

            <Button
              variant="ghost"
              size="sm"
              onClick={handleLogout}
              disabled={loggingOut}
              title="Sign out"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Logout</span>
            </Button>
          </div>
        </header>

        {user.mustChangePassword && pathname !== "/profile" && (
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900 lg:px-6">
            Security notice: You are using a temporary or newly reset password.{" "}
            <Link href="/profile" className="font-semibold underline">
              Change your password now
            </Link>
            .
          </div>
        )}

        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>

      {liveToast && (
        <div className="fixed bottom-4 right-4 z-50 w-80 max-w-[calc(100vw-2rem)] rounded-lg border border-blue-300 bg-card p-3.5 shadow-xl">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-700">
              <Bell className="h-3.5 w-3.5 shrink-0" />
              <span className="line-clamp-1">{liveToast.title}</span>
            </div>
            <button
              type="button"
              onClick={() => setLiveToast(null)}
              className="text-muted-foreground hover:text-foreground"
              aria-label="Dismiss alert"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
            {liveToast.message}
          </p>
          {liveToast.actionUrl && (
            <div className="mt-2 flex justify-end">
              <Link
                href={liveToast.actionUrl}
                onClick={() => setLiveToast(null)}
                className="text-xs font-semibold text-primary hover:underline"
              >
                Open now →
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
