import { ConfidentialityLevel, PriorityLevel, TaskStatus } from "@prisma/client";
import { z } from "zod";

export const createTaskSchema = z.object({
  title: z.string().trim().min(2, "Task title is required").max(200),
  description: z.string().trim().max(5000).optional().or(z.literal("")),
  surveyId: z.string().uuid().optional().nullable(),
  priority: z.nativeEnum(PriorityLevel).default("MEDIUM"),
  startDate: z.coerce.date().optional().nullable(),
  dueDate: z.coerce.date().optional().nullable(),
  estimatedHours: z.coerce.number().min(0).max(10000).optional().nullable(),
  confidentiality: z.nativeEnum(ConfidentialityLevel).default("INTERNAL"),
  assigneeIds: z.array(z.string().uuid()).default([]),
});

export const assignTaskSchema = z.object({
  taskId: z.string().uuid(),
  assigneeIds: z.array(z.string().uuid()).min(1, "Select at least one assignee"),
});

export const postTaskUpdateSchema = z.object({
  taskId: z.string().uuid(),
  newStatus: z.nativeEnum(TaskStatus).optional(),
  progressPercent: z.coerce.number().int().min(0).max(100).optional().nullable(),
  actualHours: z.coerce.number().min(0).max(10000).optional().nullable(),
  summary: z.string().trim().min(2, "Update summary is required").max(3000),
});

export const addTaskCommentSchema = z.object({
  taskId: z.string().uuid(),
  parentCommentId: z.string().uuid().optional().nullable(),
  targetUserId: z.string().uuid().optional().nullable().or(z.literal("")),
  body: z.string().trim().min(1, "Comment cannot be empty").max(3000),
  isClarificationRequest: z.boolean().default(false),
  confidentiality: z.nativeEnum(ConfidentialityLevel).default("INTERNAL"),
});

export const editTaskCommentSchema = z.object({
  commentId: z.string().uuid(),
  body: z.string().trim().min(1, "Comment cannot be empty").max(3000),
});

export const reopenTaskSchema = z.object({
  taskId: z.string().uuid(),
  reason: z.string().trim().min(3, "A reopen reason is required").max(1000),
});

export const editTaskSchema = z.object({
  taskId: z.string().uuid(),
  title: z.string().trim().min(2, "Task title is required").max(200),
  description: z.string().trim().max(5000).optional().or(z.literal("")),
  surveyId: z.string().uuid().optional().nullable().or(z.literal("")),
  priority: z.nativeEnum(PriorityLevel),
  dueDate: z
    .union([z.string().trim(), z.null(), z.undefined()])
    .transform((v) => {
      if (!v) return null;
      const d = new Date(v.length === 10 ? `${v}T18:00:00+05:30` : v);
      return Number.isNaN(d.getTime()) ? null : d;
    }),
  confidentiality: z.nativeEnum(ConfidentialityLevel),
});

export const reassignTaskSchema = z.object({
  taskId: z.string().uuid(),
  assigneeIds: z.array(z.string().uuid()).min(1, "Select at least one user to assign"),
  dueDate: z
    .union([z.string().trim(), z.null(), z.undefined()])
    .transform((v) => {
      if (!v) return null;
      const d = new Date(v.length === 10 ? `${v}T18:00:00+05:30` : v);
      return Number.isNaN(d.getTime()) ? null : d;
    }),
  note: z.string().trim().max(500).optional().or(z.literal("")),
});
