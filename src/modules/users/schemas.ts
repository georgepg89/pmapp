import { z } from "zod";
import { passwordPolicySchema } from "@/lib/auth/password";

export const loginSchema = z.object({
  loginId: z
    .string()
    .trim()
    .min(2, "User ID is required")
    .max(64, "User ID is too long"),
  password: z
    .string()
    .min(1, "Password is required")
    .max(128, "Password is too long"),
  rememberMe: z.boolean().optional().default(true),
});

export const changeOwnPasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: passwordPolicySchema,
    confirmPassword: z.string().min(1, "Please confirm your new password"),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "New passwords do not match",
  })
  .refine((v) => v.newPassword !== v.currentPassword, {
    path: ["newPassword"],
    message: "New password must differ from your current password",
  });

export const createUserSchema = z.object({
  loginId: z
    .string()
    .trim()
    .min(3, "User ID must be at least 3 characters")
    .max(64)
    .regex(/^[A-Za-z0-9._-]+$/, "User ID may contain only letters, numbers, '.', '_' and '-'"),
  email: z.string().trim().email("Valid email address is required").max(255),
  fullName: z.string().trim().min(2, "Full name is required").max(150),
  jobTitle: z.string().trim().max(120).optional().or(z.literal("")),
  department: z.string().trim().max(120).optional().or(z.literal("")),
  initialPassword: passwordPolicySchema,
  roleIds: z.array(z.string().uuid()).min(1, "Assign at least one role"),
});

export const updateUserSchema = z.object({
  userId: z.string().uuid(),
  email: z.string().trim().email().max(255),
  fullName: z.string().trim().min(2).max(150),
  jobTitle: z.string().trim().max(120).optional().or(z.literal("")),
  department: z.string().trim().max(120).optional().or(z.literal("")),
  isActive: z.boolean(),
});

export const adminResetPasswordSchema = z.object({
  userId: z.string().uuid(),
  newPassword: passwordPolicySchema,
});

export const assignUserRolesSchema = z.object({
  userId: z.string().uuid(),
  roleIds: z.array(z.string().uuid()).min(1, "User must hold at least one role"),
});

export const userPermissionOverrideSchema = z.object({
  userId: z.string().uuid(),
  permissionId: z.string().uuid(),
  mode: z.enum(["INHERIT", "ALLOW", "DENY"]),
  reason: z.string().trim().max(500).optional(),
});

export const createCustomRoleSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3)
    .max(64)
    .regex(/^[A-Z0-9_]+$/, "Role code must be uppercase letters, digits, or underscores"),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).optional().or(z.literal("")),
  permissionIds: z.array(z.string().uuid()),
});

export const updateRolePermissionsSchema = z.object({
  roleId: z.string().uuid(),
  permissionIds: z.array(z.string().uuid()),
});

export const updateSystemConfigSchema = z.object({
  key: z.string().trim().min(2).max(100),
  value: z.union([z.number(), z.string(), z.boolean()]),
});
