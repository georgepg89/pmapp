import { ConfidentialityLevel, NegotiationStage } from "@prisma/client";
import { z } from "zod";

export const createNegotiationThreadSchema = z.object({
  surveyId: z.string().uuid(),
  title: z.string().trim().min(2).max(200),
  counterpartyName: z.string().trim().max(200).optional().or(z.literal("")),
  confidentiality: z.nativeEnum(ConfidentialityLevel).default("CONFIDENTIAL"),
});

export const addNegotiationEntrySchema = z.object({
  threadId: z.string().uuid(),
  subject: z.string().trim().min(2).max(200),
  description: z.string().trim().min(2).max(5000),
  stage: z.nativeEnum(NegotiationStage),
  commercialDetails: z.string().trim().max(5000).optional().or(z.literal("")),
  proposedAmount: z.coerce.number().min(0).optional().nullable(),
  counterOfferAmount: z.coerce.number().min(0).optional().nullable(),
  currency: z.string().trim().min(3).max(10).default("USD"),
  nextAction: z.string().trim().max(1000).optional().or(z.literal("")),
  followUpDate: z.coerce.date().optional().nullable(),
  confidentiality: z.nativeEnum(ConfidentialityLevel).default("CONFIDENTIAL"),
});

export const editNegotiationEntrySchema = z.object({
  entryId: z.string().uuid(),
  subject: z.string().trim().min(2).max(200),
  description: z.string().trim().min(2).max(5000),
  stage: z.nativeEnum(NegotiationStage),
  commercialDetails: z.string().trim().max(5000).optional().or(z.literal("")),
  proposedAmount: z.coerce.number().min(0).optional().nullable(),
  counterOfferAmount: z.coerce.number().min(0).optional().nullable(),
  nextAction: z.string().trim().max(1000).optional().or(z.literal("")),
  followUpDate: z.coerce.date().optional().nullable(),
  editReason: z.string().trim().min(2, "Provide an edit reason").max(300),
});

export const addNegotiationReplySchema = z.object({
  entryId: z.string().uuid(),
  parentReplyId: z.string().uuid().optional().nullable(),
  body: z.string().trim().min(1).max(3000),
  confidentiality: z.nativeEnum(ConfidentialityLevel).default("CONFIDENTIAL"),
});
