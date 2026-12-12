import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/authz/permissions";
import { prisma } from "@/lib/db/prisma";
import { listAuthorizedActivities } from "@/modules/activities/service";
import { ActivitiesWorkspaceClient } from "./activities-client";

export default async function ActivitiesPage() {
  const actor = await requireSession();
  if (!hasPermission(actor, "survey:view")) {
    redirect("/");
  }

  const [{ activities, summary }, teamMembers] = await Promise.all([
    listAuthorizedActivities(actor),
    prisma.user.findMany({
      where: { isActive: true },
      orderBy: { fullName: "asc" },
      select: { id: true, fullName: true, loginId: true },
    }),
  ]);

  return (
    <ActivitiesWorkspaceClient
      canCreate={hasPermission(actor, "survey:create")}
      canEdit={hasPermission(actor, "survey:edit")}
      summary={summary}
      teamMembers={teamMembers}
      activities={activities.map((a) => ({
        id: a.id,
        title: a.title,
        activityType: a.activityType,
        location: a.location,
        description: a.description,
        scheduledDate: a.scheduledDate ? a.scheduledDate.toISOString() : null,
        timeSlot: a.timeSlot,
        capacity: a.capacity,
        expectedAttendees: a.expectedAttendees,
        vendorName: a.vendorName,
        vendorContact: a.vendorContact,
        estimatedCost: a.estimatedCost.toFixed(2),
        currency: a.currency,
        transportRequired: a.transportRequired,
        transportNotes: a.transportNotes,
        coordinatorName: a.coordinator?.fullName ?? null,
        status: a.status,
      }))}
    />
  );
}
