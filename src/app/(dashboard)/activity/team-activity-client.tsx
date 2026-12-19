"use client";

import * as React from "react";
import Link from "next/link";
import { Activity, Building2, CheckSquare, FileText, MapPin, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatDateTimeIST } from "@/lib/utils";

export interface TeamActivityItem {
  id: string;
  actorName: string;
  actorLoginId: string;
  actorRoles: string;
  actionLabel: string;
  category: "VENUE" | "HOTEL" | "TASK" | "OTHER";
  summary: string;
  createdAt: string;
  href: string | null;
}

const CATEGORY_TABS: Array<{
  id: "ALL" | "VENUE" | "HOTEL" | "TASK" | "OTHER";
  label: string;
}> = [
  { id: "ALL", label: "All Updates" },
  { id: "VENUE", label: "Venues & Checklists" },
  { id: "HOTEL", label: "Hotels" },
  { id: "TASK", label: "Tasks" },
  { id: "OTHER", label: "Docs, Costs & Others" },
];

export function TeamActivityClient({ items }: { items: TeamActivityItem[] }) {
  const [category, setCategory] = React.useState<"ALL" | "VENUE" | "HOTEL" | "TASK" | "OTHER">(
    "ALL"
  );
  const [search, setSearch] = React.useState("");

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (category !== "ALL" && item.category !== category) return false;
      if (!q) return true;
      return (
        item.actorName.toLowerCase().includes(q) ||
        item.actorRoles.toLowerCase().includes(q) ||
        item.actionLabel.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q)
      );
    });
  }, [items, category, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <Activity className="h-6 w-6 text-primary" />
            Team Activity &amp; Edit History
          </h1>
          <p className="text-sm text-muted-foreground">
            See who added venues or hotels, updated checklists, uploaded files, or updated tasks (all times in IST).
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-8"
            placeholder="Search by person, venue, hotel..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {CATEGORY_TABS.map((tab) => {
          const count =
            tab.id === "ALL"
              ? items.length
              : items.filter((i) => i.category === tab.id).length;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategory(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                category === tab.id
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "border border-border bg-card text-foreground hover:bg-accent"
              }`}
            >
              {tab.label}
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                  category === tab.id ? "bg-white/20 text-white" : "bg-muted text-muted-foreground"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Team Updates ({filtered.length})</CardTitle>
          <CardDescription>
            Showing the latest {items.length} team updates across venues, checklists, hotels, and tasks.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No team updates match your current filter.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {filtered.map((item) => {
                const Icon =
                  item.category === "VENUE"
                    ? MapPin
                    : item.category === "HOTEL"
                      ? Building2
                      : item.category === "TASK"
                        ? CheckSquare
                        : FileText;

                return (
                  <div
                    key={item.id}
                    className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5 text-sm">
                          <span className="font-semibold text-foreground">{item.actorName}</span>
                          {item.actorRoles && (
                            <Badge variant="outline" className="text-[10px]">
                              {item.actorRoles}
                            </Badge>
                          )}
                          <span className="text-muted-foreground">—</span>
                          <Badge
                            variant={
                              item.category === "VENUE"
                                ? "default"
                                : item.category === "HOTEL"
                                  ? "secondary"
                                  : "outline"
                            }
                            className="text-[11px]"
                          >
                            {item.actionLabel}
                          </Badge>
                        </div>
                        {item.summary && (
                          <div className="text-xs text-muted-foreground">{item.summary}</div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 pl-11 sm:pl-0">
                      <span className="whitespace-nowrap font-mono text-[11px] text-muted-foreground">
                        {formatDateTimeIST(item.createdAt)}
                      </span>
                      {item.href && (
                        <Link
                          href={item.href}
                          className="whitespace-nowrap rounded-md bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary hover:text-primary-foreground"
                        >
                          View →
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
