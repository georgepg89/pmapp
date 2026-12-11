import { ZodError } from "zod";
import { AuthenticationError } from "@/lib/auth/session";
import { AuthorizationError } from "@/lib/authz/permissions";

export type ActionErrorCode =
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION_ERROR"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "INTERNAL_ERROR";

export type ActionResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      error: {
        code: ActionErrorCode;
        message: string;
        fieldErrors?: Record<string, string[]>;
      };
    };

export class DomainConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DomainConflictError";
  }
}

export class DomainNotFoundError extends Error {
  constructor(message = "Record not found") {
    super(message);
    this.name = "DomainNotFoundError";
  }
}

export function actionSuccess<T>(data: T): ActionResult<T> {
  return { ok: true, data };
}

export function actionError<T = never>(
  code: ActionErrorCode,
  message: string,
  fieldErrors?: Record<string, string[]>
): ActionResult<T> {
  return { ok: false, error: { code, message, fieldErrors } };
}

export function mapErrorToActionResult<T = never>(err: unknown): ActionResult<T> {
  if (err instanceof AuthenticationError) {
    return actionError("UNAUTHORIZED", err.message);
  }
  if (err instanceof AuthorizationError) {
    return actionError(err.code, err.message);
  }
  if (err instanceof DomainNotFoundError) {
    return actionError("NOT_FOUND", err.message);
  }
  if (err instanceof DomainConflictError) {
    return actionError("CONFLICT", err.message);
  }
  if (err instanceof ZodError) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of err.issues) {
      const key = issue.path.join(".") || "form";
      fieldErrors[key] = [...(fieldErrors[key] ?? []), issue.message];
    }
    return actionError("VALIDATION_ERROR", "Please review the highlighted fields.", fieldErrors);
  }

  console.error("Unhandled action error:", err);
  return actionError(
    "INTERNAL_ERROR",
    "An unexpected error occurred while processing your request."
  );
}
