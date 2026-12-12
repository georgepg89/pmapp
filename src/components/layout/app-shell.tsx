"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Bell,
  Building2,
  Calculator,
  CalendarClock,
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
  children,
}: {
  user: ShellUserProps;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [searchTerm, setSearchTerm] = React.useState("");
  const [loggingOut, setLoggingOut] = React.useState(false);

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

            <Link
              href="/notifications"
              className="rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-foreground"
              title="Notifications"
            >
              <Bell className="h-4 w-4" />
            </Link>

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
