import { Prisma } from "@prisma/client";

export interface CostLineInput {
  categoryId: string;
  quantity: Prisma.Decimal | string | number;
  unitPrice: Prisma.Decimal | string | number;
}

export interface ComputedCostTotals {
  lineTotals: Prisma.Decimal[];
  categoryTotals: Map<string, Prisma.Decimal>;
  subtotalAmount: Prisma.Decimal;
  contingencyAmount: Prisma.Decimal;
  taxAmount: Prisma.Decimal;
  grandTotalAmount: Prisma.Decimal;
}

export function toDecimal(val: Prisma.Decimal | string | number): Prisma.Decimal {
  return val instanceof Prisma.Decimal ? val : new Prisma.Decimal(val);
}

/**
 * Performs deterministic server-side financial calculations using Decimal arithmetic
 * (zero IEEE-754 floating-point drift).
 */
export function calculateCostVersionTotals(params: {
  items: CostLineInput[];
  contingencyPercent: Prisma.Decimal | string | number;
  taxPercent: Prisma.Decimal | string | number;
  additionalCharges: Prisma.Decimal | string | number;
}): ComputedCostTotals {
  const lineTotals: Prisma.Decimal[] = [];
  const categoryTotals = new Map<string, Prisma.Decimal>();
  let subtotal = new Prisma.Decimal(0);

  for (const item of params.items) {
    const qty = toDecimal(item.quantity);
    const price = toDecimal(item.unitPrice);
    const lineTotal = qty.mul(price).toDecimalPlaces(4, Prisma.Decimal.ROUND_HALF_UP);

    lineTotals.push(lineTotal);
    subtotal = subtotal.plus(lineTotal);

    const prevCat = categoryTotals.get(item.categoryId) ?? new Prisma.Decimal(0);
    categoryTotals.set(item.categoryId, prevCat.plus(lineTotal));
  }

  subtotal = subtotal.toDecimalPlaces(4, Prisma.Decimal.ROUND_HALF_UP);

  const contingencyPct = toDecimal(params.contingencyPercent);
  const taxPct = toDecimal(params.taxPercent);
  const additional = toDecimal(params.additionalCharges).toDecimalPlaces(
    4,
    Prisma.Decimal.ROUND_HALF_UP
  );

  const contingencyAmount = subtotal
    .mul(contingencyPct)
    .div(100)
    .toDecimalPlaces(4, Prisma.Decimal.ROUND_HALF_UP);

  const taxableBase = subtotal.plus(contingencyAmount).plus(additional);
  const taxAmount = taxableBase
    .mul(taxPct)
    .div(100)
    .toDecimalPlaces(4, Prisma.Decimal.ROUND_HALF_UP);

  const grandTotalAmount = taxableBase
    .plus(taxAmount)
    .toDecimalPlaces(4, Prisma.Decimal.ROUND_HALF_UP);

  return {
    lineTotals,
    categoryTotals,
    subtotalAmount: subtotal,
    contingencyAmount,
    taxAmount,
    grandTotalAmount,
  };
}
