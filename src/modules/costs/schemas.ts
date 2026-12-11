import { ConfidentialityLevel, CostStatus } from "@prisma/client";
import { z } from "zod";

export const createCostCategorySchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[A-Z0-9_]+$/, "Category code must be uppercase letters, numbers, or underscores"),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).optional().or(z.literal("")),
});

export const createCostEstimateSchema = z.object({
  surveyId: z.string().uuid(),
  title: z.string().trim().min(2).max(200),
  currency: z.string().trim().min(3).max(10).default("USD"),
  confidentiality: z.nativeEnum(ConfidentialityLevel).default("INTERNAL"),
  contingencyPercent: z.coerce.number().min(0).max(100).default(10),
  taxPercent: z.coerce.number().min(0).max(100).default(0),
  additionalCharges: z.coerce.number().min(0).default(0),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
});

export const upsertCostLineItemSchema = z.object({
  versionId: z.string().uuid(),
  lineItemId: z.string().uuid().optional(),
  categoryId: z.string().uuid(),
  description: z.string().trim().min(2).max(300),
  quantity: z.coerce.number().positive("Quantity must be greater than zero"),
  unit: z.string().trim().min(1).max(40),
  unitPrice: z.coerce.number().min(0, "Unit price cannot be negative"),
  vendorName: z.string().trim().max(180).optional().or(z.literal("")),
  costStatus: z.nativeEnum(CostStatus).default("ESTIMATED"),
  remarks: z.string().trim().max(1000).optional().or(z.literal("")),
});

export const updateVersionRatesSchema = z.object({
  versionId: z.string().uuid(),
  contingencyPercent: z.coerce.number().min(0).max(100),
  taxPercent: z.coerce.number().min(0).max(100),
  additionalCharges: z.coerce.number().min(0),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
});

export const approveOrRejectVersionSchema = z.object({
  versionId: z.string().uuid(),
  decision: z.enum(["APPROVED", "REJECTED"]),
  reason: z.string().trim().max(1000).optional(),
});
