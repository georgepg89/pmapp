import { notFound } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { hasPermission, hasRole } from "@/lib/authz/permissions";
import { prisma } from "@/lib/db/prisma";
import { isAdminOnlyAccount } from "@/modules/schedule/service";
import { listSurveys } from "@/modules/surveys/service";
import {
  canActorDeleteTask,
  canActorReopenTask,
  getTaskDetail,
} from "@/modules/tasks/service";
import { TaskDetailClient } from "./task-detail-client";

export default async function TaskDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const actor = await requireSession();
  const { id } = await params;

  try {
    const [task, allActiveUsers, availableSurveys] = await Promise.all([
      getTaskDetail(actor, id),
      prisma.user.findMany({
        where: { isActive: true },
        orderBy: { fullName: "asc" },
        select: {
          id: true,
          fullName: true,
          rolesAssigned: { include: { role: { select: { code: true, name: true } } } },
        },
      }),
      hasPermission(actor, "survey:view") ? listSurveys(actor) : Promise.resolve([]),
    ]);
    const teamMembers = allActiveUsers.filter((m) => m.id !== actor.userId);
    const assignableUsers = allActiveUsers.filter((m) => !isAdminOnlyAccount(m));
    const canReassign =
      task.canEdit &&
      task.status !== "COMPLETED" &&
      hasPermission(actor, "task:assign");

    return (
      <TaskDetailClient
        permissions={Array.from(actor.permissions)}
        canEdit={task.canEdit}
        canReassign={canReassign}
        canReopen={canActorReopenTask(actor, task)}
        canDelete={canActorDeleteTask(actor, task)}
        teamMembers={teamMembers.map((m) => ({
          id: m.id,
          fullName: m.fullName,
          roleLabel: m.rolesAssigned.map((r) => r.role.name).join(", "),
        }))}
        assignableUsers={assignableUsers.map((m) => ({
          id: m.id,
          fullName: m.fullName,
          roleLabel: m.rolesAssigned.map((r) => r.role.name).join(", "),
        }))}
        surveys={availableSurveys.map((s) => ({
          id: s.id,
          referenceNo: s.referenceNo,
          title: s.title,
        }))}
        task={{
          id: task.id,
          referenceNo: task.referenceNo,
          title: task.title,
          description: task.description,
          status: task.status,
          priority: task.priority,
          dueDate: task.dueDate ? task.dueDate.toISOString() : null,
          confidentiality: task.confidentiality,
          reopenReason: task.reopenReason,
          survey: task.survey,
          assignees: task.assignments.map((a) => ({
            id: a.user.id,
            fullName: a.user.fullName,
          })),
          updates: task.updates.map((u) => ({
            id: u.id,
            authorName: u.author.fullName,
            previousStatus: u.previousStatus,
            newStatus: u.newStatus,
            progressPercent: u.progressPercent,
            summary: u.summary,
            createdAt: u.createdAt.toISOString(),
          })),
          comments: task.comments.map((c) => ({
            id: c.id,
            authorName: c.author.fullName,
            body: c.body,
            isClarificationRequest: c.isClarificationRequest,
            createdAt: c.createdAt.toISOString(),
            isEdited: c.updatedAt.getTime() - c.createdAt.getTime() > 2000,
            canEdit:
              c.authorId === actor.userId ||
              hasRole(actor, "SUPER_ADMIN") ||
              hasRole(actor, "ADMIN"),
          })),
        }}
      />
    );
  } catch {
    notFound();
  }
}
