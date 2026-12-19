import {
  ConfidentialEntityType,
  ConfidentialityLevel,
  ObservationType,
  PriorityLevel,
  SubVenueType,
  SurveyStatus,
  VenueType,
} from "@prisma/client";
import { z } from "zod";

const optionalSafeUrl = z
  .string()
  .trim()
  .max(1000)
  .optional()
  .or(z.literal(""))
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
      } catch {
        return false;
      }
    },
    { message: "Reference URL must start with http:// or https://" }
  );

export const createSurveySchema = z.object({
  title: z.string().trim().min(3, "Survey title is required").max(200),
  locationName: z.string().trim().min(2, "Location name is required").max(200),
  address: z.string().trim().min(3, "Address is required").max(300),
  city: z.string().trim().min(2, "City is required").max(120),
  state: z.string().trim().max(120).optional().or(z.literal("")),
  country: z.string().trim().min(2, "Country is required").max(120),
  latitude: z.coerce.number().min(-90).max(90).optional().nullable(),
  longitude: z.coerce.number().min(-180).max(180).optional().nullable(),
  venueType: z.nativeEnum(VenueType).default("INDOOR"),
  seatingCapacity: z.coerce.number().int().min(0).optional().nullable(),
  parkingCapacity: z.coerce.number().int().min(0).optional().nullable(),
  distanceFromAirportKm: z.coerce.number().min(0).max(500).optional().nullable(),
  surveyDate: z.coerce.date(),
  ownerId: z.string().uuid().optional(),
  priority: z.nativeEnum(PriorityLevel).default("MEDIUM"),
  confidentiality: z.nativeEnum(ConfidentialityLevel).default("INTERNAL"),
  description: z.string().trim().max(5000).optional().or(z.literal("")),
  assignedMemberIds: z.array(z.string().uuid()).default([]),
});

export const updateSurveySchema = z.object({
  surveyId: z.string().uuid(),
  title: z.string().trim().min(3).max(200),
  locationName: z.string().trim().min(2).max(200),
  address: z.string().trim().min(3).max(300),
  city: z.string().trim().min(2).max(120),
  state: z.string().trim().max(120).optional().or(z.literal("")),
  country: z.string().trim().min(2).max(120),
  latitude: z.coerce.number().min(-90).max(90).optional().nullable(),
  longitude: z.coerce.number().min(-180).max(180).optional().nullable(),
  venueType: z.nativeEnum(VenueType).default("INDOOR"),
  seatingCapacity: z.coerce.number().int().min(0).optional().nullable(),
  parkingCapacity: z.coerce.number().int().min(0).optional().nullable(),
  distanceFromAirportKm: z.coerce.number().min(0).max(500).optional().nullable(),
  surveyDate: z.coerce.date(),
  ownerId: z.string().uuid(),
  status: z.nativeEnum(SurveyStatus),
  priority: z.nativeEnum(PriorityLevel),
  confidentiality: z.nativeEnum(ConfidentialityLevel),
  description: z.string().trim().max(5000).optional().or(z.literal("")),
  overallEvaluation: z.string().trim().max(5000).optional().or(z.literal("")),
});

export const assignSurveyMembersSchema = z.object({
  surveyId: z.string().uuid(),
  userIds: z.array(z.string().uuid()),
});

export const createObservationSchema = z.object({
  surveyId: z.string().uuid(),
  type: z.nativeEnum(ObservationType),
  title: z.string().trim().min(2, "Title is required").max(200),
  content: z.string().trim().min(2, "Details are required").max(5000),
  confidentiality: z.nativeEnum(ConfidentialityLevel).default("INTERNAL"),
});

export const createResearchFindingSchema = z.object({
  surveyId: z.string().uuid(),
  title: z.string().trim().min(2, "Title is required").max(200),
  description: z.string().trim().min(2, "Description is required").max(5000),
  source: z.string().trim().max(200).optional().or(z.literal("")),
  referenceUrl: optionalSafeUrl,
  category: z.string().trim().min(2, "Category is required").max(100),
  confidentiality: z.nativeEnum(ConfidentialityLevel).default("INTERNAL"),
});

export const grantConfidentialAccessSchema = z
  .object({
    entityType: z.nativeEnum(ConfidentialEntityType),
    entityId: z.string().uuid(),
    granteeUserId: z.string().uuid().optional().nullable(),
    granteeRoleId: z.string().uuid().optional().nullable(),
    canView: z.boolean().default(true),
    canEdit: z.boolean().default(false),
    canExport: z.boolean().default(false),
    expiresAt: z.coerce.date().optional().nullable(),
  })
  .refine((v) => Boolean(v.granteeUserId || v.granteeRoleId), {
    message: "Select either a user or a role to grant confidential access.",
  });

export const saveVenueInspectionDetailsSchema = z.object({
  surveyId: z.string().uuid(),
  inspectionDateTime: z.string().trim().max(120).optional().or(z.literal("")),
  availableDateFrom: z.string().trim().max(40).optional().or(z.literal("")),
  availableDateTo: z.string().trim().max(40).optional().or(z.literal("")),
  availableDateRanges: z
    .array(
      z.object({
        from: z.string().trim().max(40).default(""),
        to: z.string().trim().max(40).default(""),
      })
    )
    .max(20)
    .optional(),
  contactPersonName: z.string().trim().max(250).optional().or(z.literal("")),
  contactPersonComments: z.string().trim().max(2000).optional().or(z.literal("")),
  teamResponsiveness: z.string().trim().max(150).optional().or(z.literal("")),
  teamResponsivenessComments: z.string().trim().max(2000).optional().or(z.literal("")),
  decisionMakerStatus: z.string().trim().max(200).optional().or(z.literal("")),
  decisionMakerComments: z.string().trim().max(2000).optional().or(z.literal("")),
  availableDates: z.string().trim().max(300).optional().or(z.literal("")),
  availableDatesComments: z.string().trim().max(2000).optional().or(z.literal("")),
  generalVenueComments: z.string().trim().max(3000).optional().or(z.literal("")),
});

const subVenueAnswerSchema = z.object({
  value: z.union([z.string().max(4000), z.number()]).optional().nullable(),
  comment: z.string().max(3000).optional().nullable(),
});

export const createSubVenueSchema = z.object({
  surveyId: z.string().uuid(),
  name: z.string().trim().min(2, "Sub-venue name is required").max(180),
  subVenueType: z.nativeEnum(SubVenueType),
});

export const saveSubVenueInspectionSchema = z.object({
  subVenueId: z.string().uuid(),
  name: z.string().trim().min(2, "Sub-venue name is required").max(180),
  subVenueType: z.nativeEnum(SubVenueType),
  isSelectedForEvent: z.boolean().default(true),
  responses: z.record(z.string().max(100), subVenueAnswerSchema).default({}),
  changedKeys: z.array(z.string().max(100)).max(250).optional(),
});

export const toggleSubVenueSelectionSchema = z.object({
  subVenueId: z.string().uuid(),
  isSelectedForEvent: z.boolean(),
});
