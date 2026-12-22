import { InviteResponseStatus, ScheduleEntryType } from "@prisma/client";
import { z } from "zod";

function parseIstDateTime(val: string): Date {
  const trimmed = val.trim();
  // If datetime-local format without timezone offset (YYYY-MM-DDTHH:mm), treat as IST (+05:30)
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(trimmed)) {
    return new Date(`${trimmed}+05:30`);
  }
  return new Date(trimmed);
}

export const createScheduleEntrySchema = z.object({
  title: z.string().trim().min(2, "Title is required").max(200),
  entryType: z.nativeEnum(ScheduleEntryType).default(ScheduleEntryType.APPOINTMENT),
  location: z.string().trim().min(2, "Location / Where is required").max(250),
  startAt: z
    .string()
    .min(1, "Date & time is required")
    .transform((v) => parseIstDateTime(v))
    .refine((d) => !Number.isNaN(d.getTime()), "Invalid date & time"),
  endAt: z
    .string()
    .optional()
    .nullable()
    .transform((v) => (v && v.trim() ? parseIstDateTime(v) : null))
    .refine((d) => d === null || !Number.isNaN(d.getTime()), "Invalid end time"),
  notes: z.string().trim().max(3000).optional().or(z.literal("")),
  surveyId: z.string().uuid().optional().nullable().or(z.literal("")),
  participantIds: z.array(z.string().uuid()).max(50).default([]),
});

export const updateScheduleEntrySchema = createScheduleEntrySchema.extend({
  scheduleId: z.string().uuid(),
});

export const respondScheduleInviteSchema = z.object({
  scheduleId: z.string().uuid(),
  responseStatus: z.enum([InviteResponseStatus.ACCEPTED, InviteResponseStatus.DECLINED]),
  responseNote: z.string().trim().max(300).optional().or(z.literal("")),
});

export const addScheduleCommentSchema = z.object({
  scheduleId: z.string().uuid(),
  body: z.string().trim().min(1, "Please enter a question or reply").max(2000),
});

export const completeScheduleEntrySchema = z.object({
  scheduleId: z.string().uuid(),
  followUpNotes: z.string().trim().max(3000).optional().or(z.literal("")),
});

export const rescheduleScheduleEntrySchema = z.object({
  scheduleId: z.string().uuid(),
  startAt: z
    .string()
    .min(1, "New date & time is required")
    .transform((v) => parseIstDateTime(v))
    .refine((d) => !Number.isNaN(d.getTime()), "Invalid new date & time"),
  endAt: z
    .string()
    .optional()
    .nullable()
    .transform((v) => (v && v.trim() ? parseIstDateTime(v) : null))
    .refine((d) => d === null || !Number.isNaN(d.getTime()), "Invalid end time"),
  reason: z.string().trim().min(2, "Please enter a reason for rescheduling").max(1000),
});
