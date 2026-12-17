import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatRoleLabel(roleCode: string): string {
  if (roleCode === "SUPER_ADMIN") return "ADMIN";
  return roleCode.replace(/_/g, " ");
}

export const APP_TIMEZONE = "Asia/Kolkata";

export function formatDateTimeIST(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: APP_TIMEZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).formatToParts(date);

  const map = new Map(parts.map((p) => [p.type, p.value]));
  const day = map.get("day") ?? "";
  const month = map.get("month") ?? "";
  const year = map.get("year") ?? "";
  const hour = map.get("hour") ?? "";
  const minute = map.get("minute") ?? "";
  const period = (map.get("dayPeriod") ?? "").toUpperCase();

  return `${day} ${month} ${year}, ${hour}:${minute} ${period} IST`;
}

export function formatDateTime(value: Date | string | null | undefined): string {
  return formatDateTimeIST(value);
}
