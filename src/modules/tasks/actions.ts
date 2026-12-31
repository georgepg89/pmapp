"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSession } from "@/lib/auth/session";
import {
  ActionResult,
  actionSuccess,
  mapErrorToActionResult,
} from "@/lib/actions/result";
import {
  addTaskCommentSchema,
  createTaskSchema,
  editTaskCommentSchema,
  editTaskSchema,
  postTaskUpdateSchema,
  reassignTaskSchema,
  reopenTaskSchema,
} from "@/modules/tasks/schemas";
import {
  addTaskComment,
  archiveTask,
  createTask,
  deleteTask,
  editTask,
  editTaskComment,
  postTaskUpdate,
  reassignTask,
  reopenCompletedTask,
} from "@/modules/tasks/service";

async function getMeta() {
  const hdrs = await headers();
  const forwarded = hdrs.get("x-forwarded-for");
  return {
    ipAddress: forwarded ? forwarded.split(",")[0]?.trim() : hdrs.get("x-real-ip"),
    userAgent: hdrs.get("user-agent"),
  };
}

export async function createTaskAction(
  raw: unknown
): Promise<ActionResult<{ id: string; referenceNo: string }>> {
  try {
    const actor = await requireSession();
    const parsed = createTaskSchema.parse(raw);
    const created = await createTask(actor, parsed, await getMeta());
    revalidatePath("/tasks");
    revalidatePath("/my-tasks");
    revalidatePath("/notifications");
    revalidatePath("/");
    if (parsed.surveyId) revalidatePath(`/surveys/${parsed.surveyId}`);
    return actionSuccess({ id: created.id, referenceNo: created.referenceNo });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function postTaskUpdateAction(
  raw: unknown
): Promise<ActionResult<{ updated: true }>> {
  try {
    const actor = await requireSession();
    const parsed = postTaskUpdateSchema.parse(raw);
    await postTaskUpdate(actor, parsed, await getMeta());
    revalidatePath("/tasks");
    revalidatePath("/my-tasks");
    revalidatePath(`/tasks/${parsed.taskId}`);
    revalidatePath("/notifications");
    revalidatePath("/");
    return actionSuccess({ updated: true });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function addTaskCommentAction(
  raw: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireSession();
    const parsed = addTaskCommentSchema.parse(raw);
    const comment = await addTaskComment(actor, parsed, await getMeta());
    revalidatePath(`/tasks/${parsed.taskId}`);
    revalidatePath("/notifications");
    revalidatePath("/");
    return actionSuccess({ id: comment.id });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function editTaskCommentAction(
  raw: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireSession();
    const parsed = editTaskCommentSchema.parse(raw);
    const updated = await editTaskComment(actor, parsed, await getMeta());
    revalidatePath(`/tasks/${updated.taskId}`);
    return actionSuccess({ id: updated.id });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function editTaskAction(
  raw: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireSession();
    const parsed = editTaskSchema.parse(raw);
    const updated = await editTask(
      actor,
      {
        taskId: parsed.taskId,
        title: parsed.title,
        description: parsed.description,
        surveyId: parsed.surveyId || null,
        priority: parsed.priority,
        dueDate: parsed.dueDate,
        confidentiality: parsed.confidentiality,
      },
      await getMeta()
    );
    revalidatePath("/tasks");
    revalidatePath("/my-tasks");
    revalidatePath(`/tasks/${parsed.taskId}`);
    revalidatePath("/schedule");
    revalidatePath("/");
    if (updated.previousSurveyId) revalidatePath(`/surveys/${updated.previousSurveyId}`);
    if (updated.nextSurveyId && updated.nextSurveyId !== updated.previousSurveyId) {
      revalidatePath(`/surveys/${updated.nextSurveyId}`);
    }
    return actionSuccess({ id: updated.id });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function reassignTaskAction(
  raw: unknown
): Promise<ActionResult<{ reassigned: true }>> {
  try {
    const actor = await requireSession();
    const parsed = reassignTaskSchema.parse(raw);
    await reassignTask(actor, parsed, await getMeta());
    revalidatePath("/tasks");
    revalidatePath("/my-tasks");
    revalidatePath(`/tasks/${parsed.taskId}`);
    revalidatePath("/schedule");
    revalidatePath("/notifications");
    revalidatePath("/");
    return actionSuccess({ reassigned: true });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function reopenTaskAction(
  raw: unknown
): Promise<ActionResult<{ reopened: true }>> {
  try {
    const actor = await requireSession();
    const parsed = reopenTaskSchema.parse(raw);
    await reopenCompletedTask(actor, parsed.taskId, parsed.reason, await getMeta());
    revalidatePath("/tasks");
    revalidatePath("/my-tasks");
    revalidatePath(`/tasks/${parsed.taskId}`);
    revalidatePath("/notifications");
    revalidatePath("/");
    return actionSuccess({ reopened: true });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function archiveTaskAction(
  taskId: string
): Promise<ActionResult<{ archived: true }>> {
  try {
    const actor = await requireSession();
    const id = z.string().uuid().parse(taskId);
    await archiveTask(actor, id, await getMeta());
    revalidatePath("/tasks");
    revalidatePath("/my-tasks");
    revalidatePath("/timeline");
    revalidatePath("/");
    return actionSuccess({ archived: true });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function deleteTaskAction(
  taskId: string
): Promise<ActionResult<{ deleted: true; referenceNo: string }>> {
  try {
    const actor = await requireSession();
    const id = z.string().uuid().parse(taskId);
    const deleted = await deleteTask(actor, id, await getMeta());
    revalidatePath("/tasks");
    revalidatePath("/my-tasks");
    revalidatePath("/timeline");
    revalidatePath("/notifications");
    revalidatePath("/");
    if (deleted.surveyId) {
      revalidatePath(`/surveys/${deleted.surveyId}`);
    }
    return actionSuccess({ deleted: true, referenceNo: deleted.referenceNo });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}
