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
  ClipboardList,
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
  UserCircle,
  Users,
  X,
} from "lucide-react";
import { cn, formatRoleLabel } from "@/lib/utils";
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
  { label: "Tasks", href: "/tasks", icon: CheckSquare, requiredPermission: "task:view" },
  { label: "Timeline", href: "/timeline", icon: CalendarClock, requiredPermission: "survey:view" },
  { label: "Reports", href: "/reports", icon: FileBarChart2, requiredPermission: "report:view" },
];

const ADMIN_NAV: NavItem[] = [
  { label: "Team Management", href: "/admin/users", icon: Users, requiredPermission: "users:view" },
  { label: "Roles & Permissions", href: "/admin/roles", icon: ShieldCheck, requiredPermission: "permissions:manage" },
  { label: "Checklist Templates", href: "/admin/checklists", icon: ClipboardList, requiredPermission: "checklist_template:manage" },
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
  const bellRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    setUnreadCount(initialUnreadCount);
    setNotifications(initialNotifications);
  }, [initialUnreadCount, initialNotifications]);

  // Poll for new unread alerts every 30s so assigned users & ICC/ICCA see alerts live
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
          setUnreadCount(json.data.unreadCount);
          setNotifications(json.data.items);
        }
      } catch {
        // Ignore transient network errors during background polling
      }
    }

    const timer = window.setInterval(refreshUnread, 30000);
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
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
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
                              {n.createdAt.slice(0, 16).replace("T", " ")}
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
    </div>
  );
}
