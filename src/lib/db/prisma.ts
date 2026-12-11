import { Prisma, PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

/**
 * Generates an atomic, year-scoped reference number such as SRV-2026-0001.
 * Must be called inside a Prisma transaction when paired with record creation.
 */
export async function nextReferenceNumber(
  tx: Prisma.TransactionClient,
  prefix: "SRV" | "TSK" | "RPT",
  year: number = new Date().getUTCFullYear()
): Promise<string> {
  const counter = await tx.sequenceCounter.upsert({
    where: { prefix_year: { prefix, year } },
    update: { currentValue: { increment: 1 } },
    create: { prefix, year, currentValue: 1 },
  });

  const seq = String(counter.currentValue).padStart(4, "0");
  return `${prefix}-${year}-${seq}`;
}
