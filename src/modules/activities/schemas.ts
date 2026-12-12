import { ActivityStatus, ActivityType, ConfidentialityLevel } from "@prisma/client";
import { z } from "zod";

export const createActivitySchema = z.object({
  title: z.string().trim().min(2, "Activity title is required").max(200),
  activityType: z.nativeEnum(ActivityType).default("TOURIST_ATTRACTION"),
  location: z.string().trim().min(2, "Location is required").max(200),
  description: z.string().trim().max(4000).optional().or(z.literal("")),
  scheduledDate: z.coerce.date().optional().nullable(),
  timeSlot: z.string().trim().max(80).optional().or(z.literal("")),
  capacity: z.coerce.number().int().min(1).default(100),
  expectedAttendees: z.coerce.number().int().min(0).default(0),
  vendorName: z.string().trim().max(180).optional().or(z.literal("")),
  vendorContact: z.string().trim().max(150).optional().or(z.literal("")),
  estimatedCost: z.coerce.number().min(0).default(0),
  currency: z.string().trim().min(3).max(10).default("INR"),
  transportRequired: z.boolean().default(true),
  transportNotes: z.string().trim().max(2000).optional().or(z.literal("")),
  coordinatorId: z.string().uuid().optional().nullable(),
  status: z.nativeEnum(ActivityStatus).default("PLANNED"),
  confidentiality: z.nativeEnum(ConfidentialityLevel).default("INTERNAL"),
});

export const updateActivityStatusSchema = z.object({
  activityId: z.string().uuid(),
  status: z.nativeEnum(ActivityStatus),
  expectedAttendees: z.coerce.number().int().min(0).optional(),
  coordinatorId: z.string().uuid().optional().nullable(),
});
