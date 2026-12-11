import { MilestoneStatus, PriorityLevel } from "@prisma/client";
import { z } from "zod";

export const createMilestoneSchema = z.object({
  surveyId: z.string().uuid(),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(2000).optional().or(z.literal("")),
  category: z.string().trim().min(2).max(64).default("Inspection"),
  startDate: z.coerce.date(),
  dueDate: z.coerce.date(),
  assignedToId: z.string().uuid().optional().nullable(),
  relatedTaskId: z.string().uuid().optional().nullable(),
  priority: z.nativeEnum(PriorityLevel).default("MEDIUM"),
});

export const updateMilestoneStatusSchema = z.object({
  milestoneId: z.string().uuid(),
  status: z.nativeEnum(MilestoneStatus),
});
