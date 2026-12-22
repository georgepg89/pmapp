import { ConfidentialityLevel, HotelCategory, HotelStatus } from "@prisma/client";
import { z } from "zod";

export const createHotelSchema = z.object({
  surveyId: z.string().uuid().optional().nullable().or(z.literal("")),
  surveyIds: z.array(z.string().uuid()).max(50).optional(),
  name: z.string().trim().min(2, "Hotel name is required").max(200),
  category: z.nativeEnum(HotelCategory).default("FOUR_STAR"),
  area: z.string().trim().max(150).default("Kochi"),
  address: z.string().trim().min(2, "Address / location is required").max(300),
  distanceToVenueKm: z.coerce.number().min(0).max(500).optional().nullable(),
  totalRooms: z.coerce.number().int().min(0).default(0),
  blockedRooms: z.coerce.number().int().min(0).default(0),
  guestsPerRoom: z.coerce.number().int().min(1).max(10).default(2),
  nights: z.coerce.number().int().min(1).max(30).default(3),
  ratePerNight: z.coerce.number().min(0).default(0),
  gstPercent: z.coerce.number().min(0).max(100).default(12),
  currency: z.string().trim().min(3).max(10).default("INR"),
  mealPlan: z.string().trim().max(64).default("CP (Breakfast Included)"),
  checkInDate: z.coerce.date().optional().nullable(),
  checkOutDate: z.coerce.date().optional().nullable(),
  contactPerson: z.string().trim().max(150).optional().or(z.literal("")),
  contactPhone: z.string().trim().max(64).optional().or(z.literal("")),
  contactEmail: z.string().trim().email().max(255).optional().or(z.literal("")),
  status: z.nativeEnum(HotelStatus).default("SHORTLISTED"),
  notes: z.string().trim().max(4000).optional().or(z.literal("")),
  confidentiality: z.nativeEnum(ConfidentialityLevel).default("INTERNAL"),
});

const hotelAnswerSchema = z.object({
  value: z.union([z.string().max(4000), z.number()]).optional().nullable(),
  secondaryValue: z.union([z.string().max(4000), z.number()]).optional().nullable(),
  ranges: z
    .array(
      z.object({
        from: z.string().trim().max(40).default(""),
        to: z.string().trim().max(40).default(""),
      })
    )
    .max(20)
    .optional()
    .nullable(),
  venueDistances: z
    .array(
      z.object({
        surveyId: z.string().trim().max(64).default(""),
        venueName: z.string().trim().max(200).default(""),
        distanceKm: z.string().trim().max(60).default(""),
        transportMode: z.string().trim().max(200).default(""),
        travelTimeMinutes: z.string().trim().max(60).default(""),
        comment: z.string().trim().max(1000).default(""),
      })
    )
    .max(20)
    .optional()
    .nullable(),
  comment: z.string().max(3000).optional().nullable(),
});

export const saveHotelInspectionSchema = z.object({
  hotelId: z.string().uuid(),
  surveyId: z.string().uuid().optional().nullable().or(z.literal("")),
  surveyIds: z.array(z.string().uuid()).max(50).optional(),
  name: z.string().trim().min(2, "Hotel name is required").max(200),
  category: z.nativeEnum(HotelCategory),
  area: z.string().trim().max(150).optional().or(z.literal("")),
  address: z.string().trim().min(2, "Address / location is required").max(300),
  status: z.nativeEnum(HotelStatus),
  inspectionResponses: z.record(z.string().max(100), hotelAnswerSchema).default({}),
  changedKeys: z.array(z.string().max(100)).max(250).optional(),
});

export const updateHotelStatusSchema = z.object({
  hotelId: z.string().uuid(),
  status: z.nativeEnum(HotelStatus),
  blockedRooms: z.coerce.number().int().min(0).optional(),
  ratePerNight: z.coerce.number().min(0).optional(),
  gstPercent: z.coerce.number().min(0).max(100).optional(),
  notes: z.string().trim().max(4000).optional(),
});
