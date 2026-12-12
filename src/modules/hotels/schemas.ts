import { ConfidentialityLevel, HotelCategory, HotelStatus } from "@prisma/client";
import { z } from "zod";

export const createHotelSchema = z.object({
  name: z.string().trim().min(2, "Hotel name is required").max(200),
  category: z.nativeEnum(HotelCategory).default("FOUR_STAR"),
  area: z.string().trim().min(2, "Area in Kochi is required").max(150),
  address: z.string().trim().min(2, "Address is required").max(300),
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

export const updateHotelStatusSchema = z.object({
  hotelId: z.string().uuid(),
  status: z.nativeEnum(HotelStatus),
  blockedRooms: z.coerce.number().int().min(0).optional(),
  ratePerNight: z.coerce.number().min(0).optional(),
  gstPercent: z.coerce.number().min(0).max(100).optional(),
  notes: z.string().trim().max(4000).optional(),
});
