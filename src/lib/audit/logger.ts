import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { redactAuditPayload } from "@/lib/audit/redact";

export interface AuditLogInput {
  userId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  metadata?: Record<string, unknown> | null;
  previousValue?: unknown;
  newValue?: unknown;
}

function toPrismaJson(value: unknown): Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput | undefined {
  if (value === undefined) return undefined;
  if (value === null) return Prisma.JsonNull;
  return redactAuditPayload(value) as Prisma.InputJsonValue;
}

/**
 * Append-only audit writer. Never exposes update or delete operations.
 */
export async function recordActivityLog(
  input: AuditLogInput,
  tx?: Prisma.TransactionClient
): Promise<void> {
  const client = tx ?? prisma;

  await client.activityLog.create({
    data: {
      userId: input.userId ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      ipAddress: input.ipAddress ?? null,
      userAgent: input.userAgent ? input.userAgent.slice(0, 500) : null,
      metadata: toPrismaJson(input.metadata),
      previousValue: toPrismaJson(input.previousValue),
      newValue: toPrismaJson(input.newValue),
    },
  });
}
