export interface GenericChecklistAnswer {
  value?: string | number | null;
  secondaryValue?: string | number | null;
  ranges?: Array<{ from: string; to: string }> | null;
  venueDistances?: Array<{
    surveyId?: string;
    venueName?: string;
    distanceKm?: string;
    transportMode?: string;
    travelTimeMinutes?: string;
    comment?: string;
  }> | null;
  comment?: string | null;
}

function hasAnswerContent(ans: GenericChecklistAnswer | undefined | null): boolean {
  if (!ans || typeof ans !== "object") return false;
  if (ans.value != null && String(ans.value).trim() !== "") return true;
  if (ans.secondaryValue != null && String(ans.secondaryValue).trim() !== "") return true;
  if (ans.comment != null && String(ans.comment).trim() !== "") return true;
  if (
    Array.isArray(ans.ranges) &&
    ans.ranges.some((r) => (r.from && r.from.trim() !== "") || (r.to && r.to.trim() !== ""))
  ) {
    return true;
  }
  if (
    Array.isArray(ans.venueDistances) &&
    ans.venueDistances.some(
      (v) =>
        Boolean(v.surveyId?.trim()) ||
        Boolean(v.venueName?.trim()) ||
        Boolean(v.distanceKm?.trim()) ||
        Boolean(v.transportMode?.trim()) ||
        Boolean(v.travelTimeMinutes?.trim()) ||
        Boolean(v.comment?.trim())
    )
  ) {
    return true;
  }
  return false;
}

/**
 * Smart Field-Level Merge for simultaneous checklist editing.
 *
 * - When `changedKeys` is supplied (the exact question keys touched by this user in the UI),
 *   only those keys are updated/cleared on top of the latest database snapshot (`existing`).
 *   All untouched keys preserve whatever teammates saved concurrently.
 * - When `changedKeys` is omitted (e.g. legacy/API calls), non-empty incoming answers
 *   update `existing` without wiping untouched keys that are blank in `incoming`.
 */
export function mergeChecklistResponses<T extends GenericChecklistAnswer>(
  existingRaw: unknown,
  incoming: Record<string, T | undefined>,
  changedKeys?: string[]
): Record<string, T> {
  const merged: Record<string, T> = {};
  if (existingRaw && typeof existingRaw === "object" && !Array.isArray(existingRaw)) {
    for (const [k, v] of Object.entries(existingRaw as Record<string, T | undefined>)) {
      if (v && typeof v === "object") {
        merged[k] = { ...v } as T;
      }
    }
  }

  if (Array.isArray(changedKeys)) {
    const touched = new Set(changedKeys);
    for (const key of touched) {
      const nextVal = incoming[key];
      if (nextVal && hasAnswerContent(nextVal)) {
        merged[key] = { ...nextVal } as T;
      } else {
        delete merged[key];
      }
    }
    return merged;
  }

  for (const [key, nextVal] of Object.entries(incoming)) {
    if (nextVal && hasAnswerContent(nextVal)) {
      merged[key] = { ...nextVal } as T;
    }
  }
  return merged;
}
