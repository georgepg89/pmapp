import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/authz/permissions";
import { prisma } from "@/lib/db/prisma";
import { TeamActivityClient, type TeamActivityItem } from "./team-activity-client";

const OPERATIONAL_ACTIONS: Record<
  string,
  { label: string; category: "VENUE" | "HOTEL" | "TASK" | "OTHER" }
> = {
  SURVEY_CREATED: { label: "Added Venue", category: "VENUE" },
  SURVEY_UPDATED: { label: "Updated Venue Details", category: "VENUE" },
  SURVEY_DELETED: { label: "Deleted Venue", category: "VENUE" },
  SURVEY_ASSIGNMENTS_UPDATED: { label: "Updated Venue Team", category: "VENUE" },
  VENUE_INSPECTION_DETAILS_SAVED: { label: "Updated Venue Contact & Visit Info", category: "VENUE" },
  SUB_VENUE_CREATED: { label: "Added Sub-Venue Checklist", category: "VENUE" },
  SUB_VENUE_INSPECTION_SAVED: { label: "Updated Sub-Venue Checklist", category: "VENUE" },
  SUB_VENUE_SELECTION_TOGGLED: { label: "Changed Sub-Venue Selection", category: "VENUE" },
  SUB_VENUE_DELETED: { label: "Removed Sub-Venue Checklist", category: "VENUE" },
  CHECKLIST_RESPONSE_UPDATED: { label: "Updated Checklist Item", category: "VENUE" },
  HOTEL_CREATED: { label: "Added Hotel", category: "HOTEL" },
  HOTEL_UPDATED: { label: "Updated Hotel", category: "HOTEL" },
  HOTEL_INSPECTION_SAVED: { label: "Updated Hotel Checklist", category: "HOTEL" },
  HOTEL_DELETED: { label: "Deleted Hotel", category: "HOTEL" },
  TASK_CREATED: { label: "Created Task", category: "TASK" },
  TASK_PROGRESS_UPDATED: { label: "Updated Task Progress", category: "TASK" },
  TASK_STATUS_CHANGED: { label: "Changed Task Status", category: "TASK" },
  TASK_COMMENT_POSTED: { label: "Commented on Task", category: "TASK" },
  TASK_CLARIFICATION_REQUESTED: { label: "Requested ICC/ICCA Help on Task", category: "TASK" },
  TASK_REOPENED: { label: "Reopened Task", category: "TASK" },
  TASK_ARCHIVED: { label: "Archived Task", category: "TASK" },
  TASK_DELETED: { label: "Deleted Task", category: "TASK" },
  ACTIVITY_CREATED: { label: "Added Attendee Activity", category: "OTHER" },
  ACTIVITY_UPDATED: { label: "Updated Attendee Activity", category: "OTHER" },
  ATTACHMENT_UPLOADED: { label: "Uploaded Document / Photo", category: "OTHER" },
  ATTACHMENT_DELETED: { label: "Deleted Document / Photo", category: "OTHER" },
  COST_ESTIMATE_CREATED: { label: "Created Cost Estimate", category: "OTHER" },
  COST_VERSION_CREATED: { label: "Created Cost Version", category: "OTHER" },
  COST_VERSION_SUBMITTED: { label: "Submitted Cost Estimate", category: "OTHER" },
  COST_VERSION_APPROVED: { label: "Approved Cost Estimate", category: "OTHER" },
  NEGOTIATION_THREAD_CREATED: { label: "Started Negotiation", category: "OTHER" },
  NEGOTIATION_ENTRY_CREATED: { label: "Logged Negotiation Update", category: "OTHER" },
  MILESTONE_CREATED: { label: "Added Timeline Milestone", category: "OTHER" },
  MILESTONE_UPDATED: { label: "Updated Timeline Milestone", category: "OTHER" },
  SCHEDULE_CREATED: { label: "Added Work Schedule / Appointment", category: "OTHER" },
  SCHEDULE_UPDATED: { label: "Updated Work Schedule / Appointment", category: "OTHER" },
  SCHEDULE_INVITE_ACCEPTED: { label: "Accepted Appointment / Joint Call", category: "OTHER" },
  SCHEDULE_INVITE_DECLINED: { label: "Declined Appointment / Joint Call", category: "OTHER" },
  SCHEDULE_COMMENT_POSTED: { label: "Posted Question / Reply on Schedule", category: "OTHER" },
  SCHEDULE_COMPLETED: { label: "Closed Schedule (Completed)", category: "OTHER" },
  SCHEDULE_FOLLOWUP_UPDATED: { label: "Updated Schedule Follow-Up Notes", category: "OTHER" },
  SCHEDULE_REOPENED: { label: "Reopened Schedule", category: "OTHER" },
  SCHEDULE_DELETED: { label: "Removed Schedule Entry", category: "OTHER" },
};

function describeMetadata(action: string, metaRaw: unknown): string {
  if (!metaRaw || typeof metaRaw !== "object" || Array.isArray(metaRaw)) {
    return "";
  }
  const m = metaRaw as Record<string, unknown>;
  const parts: string[] = [];

  if (typeof m.referenceNo === "string" && m.referenceNo) parts.push(m.referenceNo);
  if (typeof m.title === "string" && m.title) parts.push(`"${m.title}"`);
  if (typeof m.subVenueName === "string" && m.subVenueName) {
    parts.push(`Sub-Venue: "${m.subVenueName}"`);
  }
  if (typeof m.hotelName === "string" && m.hotelName) {
    parts.push(`Hotel: "${m.hotelName}"`);
  }
  if (typeof m.name === "string" && m.name && !m.hotelName && !m.subVenueName) {
    parts.push(`"${m.name}"`);
  }
  if (typeof m.fileName === "string" && m.fileName) {
    parts.push(`File: ${m.fileName}`);
  }
  if (typeof m.answeredCount === "number" && m.answeredCount > 0) {
    parts.push(`${m.answeredCount} checklist items filled`);
  }
  if (typeof m.seatingCapacity === "number" && m.seatingCapacity > 0) {
    parts.push(`Seating: ${m.seatingCapacity.toLocaleString("en-IN")}`);
  }
  if (typeof m.totalBlockableRooms === "number" && m.totalBlockableRooms > 0) {
    parts.push(`Blockable: ${m.totalBlockableRooms} rooms`);
  }

  return parts.join(" • ");
}

export default async function TeamActivityPage() {
  const actor = await requireSession();
  if (!hasPermission(actor, "survey:view") && !hasPermission(actor, "task:view")) {
    redirect("/");
  }

  const allowedActionKeys = Object.keys(OPERATIONAL_ACTIONS);

  const logs = await prisma.activityLog.findMany({
    where: {
      action: { in: allowedActionKeys },
    },
    orderBy: { createdAt: "desc" },
    take: 150,
    include: {
      user: {
        select: {
          fullName: true,
          loginId: true,
          rolesAssigned: {
            include: { role: { select: { name: true } } },
          },
        },
      },
    },
  });

  const items: TeamActivityItem[] = logs.map((log) => {
    const def = OPERATIONAL_ACTIONS[log.action] ?? {
      label: log.action.replace(/_/g, " "),
      category: "OTHER" as const,
    };
    const roleNames = log.user?.rolesAssigned.map((r) => r.role.name).join(", ") ?? "";
    const meta = (log.metadata as Record<string, unknown> | null) ?? null;

    let href: string | null = null;
    if (log.entityType === "Survey" && log.action !== "SURVEY_DELETED" && log.entityId) {
      href = `/surveys/${log.entityId}`;
    } else if (
      log.entityType === "VenueSubInspection" &&
      typeof meta?.surveyId === "string"
    ) {
      href = `/surveys/${meta.surveyId}`;
    } else if (log.entityType === "Hotel" && log.action !== "HOTEL_DELETED") {
      href = "/hotels";
    } else if (log.entityType === "Task" && log.action !== "TASK_DELETED" && log.entityId) {
      href = `/tasks/${log.entityId}`;
    } else if (log.entityType === "TeamScheduleEntry" && log.action !== "SCHEDULE_DELETED") {
      href = "/schedule";
    }

    return {
      id: log.id,
      actorName: log.user?.fullName ?? "System",
      actorLoginId: log.user?.loginId ?? "",
      actorRoles: roleNames,
      actionLabel: def.label,
      category: def.category,
      summary: describeMetadata(log.action, log.metadata),
      createdAt: log.createdAt.toISOString(),
      href,
    };
  });

  return <TeamActivityClient items={items} />;
}
