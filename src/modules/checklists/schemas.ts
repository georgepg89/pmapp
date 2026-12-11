import { ChecklistItemStatus, ChecklistResponseType } from "@prisma/client";
import { z } from "zod";

export const templateItemInputSchema = z.object({
  sortOrder: z.coerce.number().int().min(0),
  name: z.string().trim().min(2, "Item name is required").max(200),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  category: z.string().trim().min(2, "Category is required").max(100),
  responseType: z.nativeEnum(ChecklistResponseType),
  options: z.array(z.string().trim().min(1)).optional(),
  isMandatory: z.boolean().default(false),
});

export const createChecklistTemplateSchema = z.object({
  name: z.string().trim().min(2, "Template name is required").max(180),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  category: z.string().trim().min(2, "Category is required").max(100),
  items: z.array(templateItemInputSchema).min(1, "Include at least one checklist item"),
});

export const applyChecklistTemplateSchema = z.object({
  surveyId: z.string().uuid(),
  templateId: z.string().uuid(),
});

export const saveChecklistResponseSchema = z.object({
  responseId: z.string().uuid(),
  status: z.nativeEnum(ChecklistItemStatus),
  responseValue: z.string().trim().max(2000).optional().nullable(),
  numericValue: z.coerce.number().optional().nullable(),
  dateValue: z.coerce.date().optional().nullable(),
  comments: z.string().trim().max(2000).optional().nullable(),
});
