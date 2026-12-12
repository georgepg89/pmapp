import { PrismaClient } from "@prisma/client";
import { hash } from "@node-rs/argon2";

const prisma = new PrismaClient();

const PERMISSIONS: Array<{ code: string; module: string; action: string; description: string }> = [
  // Users & Admin
  { code: "users:view", module: "users", action: "view", description: "View internal team directory and user profiles" },
  { code: "users:manage", module: "users", action: "manage", description: "Create, edit, activate/deactivate users and reset passwords" },
  { code: "permissions:manage", module: "permissions", action: "manage", description: "Manage roles, role permissions, and user permission overrides" },
  { code: "config:manage", module: "config", action: "manage", description: "Manage application security and operational settings" },
  { code: "audit:view", module: "audit", action: "view", description: "View centralized append-only activity logs" },

  // Surveys
  { code: "survey:view", module: "survey", action: "view", description: "View authorized location surveys" },
  { code: "survey:create", module: "survey", action: "create", description: "Create new location surveys" },
  { code: "survey:edit", module: "survey", action: "edit", description: "Edit location survey details" },
  { code: "survey:delete", module: "survey", action: "delete", description: "Archive or soft-delete location surveys" },
  { code: "survey:assign", module: "survey", action: "assign", description: "Assign team members to surveys" },
  { code: "survey:approve", module: "survey", action: "approve", description: "Approve survey evaluations" },
  { code: "survey:export", module: "survey", action: "export", description: "Export authorized survey summaries" },

  // Checklists
  { code: "checklist_template:manage", module: "checklist", action: "manage_template", description: "Create and update reusable inspection checklist templates" },
  { code: "checklist_response:edit", module: "checklist", action: "edit_response", description: "Complete and update survey inspection checklists" },

  // Observations & Research
  { code: "observation:view", module: "observation", action: "view", description: "View survey pros, cons, opportunities, risks, and notes" },
  { code: "observation:create", module: "observation", action: "create", description: "Add pros, cons, opportunities, risks, and notes" },
  { code: "observation:edit", module: "observation", action: "edit", description: "Edit survey observations" },
  { code: "observation:delete", module: "observation", action: "delete", description: "Soft-delete survey observations" },
  { code: "research:view", module: "research", action: "view", description: "View research and reference findings" },
  { code: "research:create", module: "research", action: "create", description: "Add research and reference findings" },
  { code: "research:edit", module: "research", action: "edit", description: "Edit research and reference findings" },
  { code: "research:delete", module: "research", action: "delete", description: "Soft-delete research findings" },

  // Costs
  { code: "cost:view", module: "cost", action: "view", description: "View authorized cost estimates" },
  { code: "cost:create", module: "cost", action: "create", description: "Create cost estimates and versions" },
  { code: "cost:edit", module: "cost", action: "edit", description: "Edit draft cost estimate versions" },
  { code: "cost:approve", module: "cost", action: "approve", description: "Approve or reject submitted cost estimate versions" },
  { code: "cost:category_manage", module: "cost", action: "category_manage", description: "Create and manage cost categories" },
  { code: "cost:export", module: "cost", action: "export", description: "Export authorized cost breakdowns" },

  // Negotiations
  { code: "negotiation:view", module: "negotiation", action: "view", description: "View authorized negotiation threads and updates" },
  { code: "negotiation:create", module: "negotiation", action: "create", description: "Create negotiation threads and log entries" },
  { code: "negotiation:edit", module: "negotiation", action: "edit", description: "Edit negotiation entries while preserving revision history" },
  { code: "negotiation:reply", module: "negotiation", action: "reply", description: "Post replies in negotiation discussions" },

  // Tasks & Milestones
  { code: "task:view", module: "task", action: "view", description: "View authorized tasks" },
  { code: "task:create", module: "task", action: "create", description: "Create tasks" },
  { code: "task:assign", module: "task", action: "assign", description: "Assign tasks to team members" },
  { code: "task:update_progress", module: "task", action: "update_progress", description: "Post task updates and comments" },
  { code: "task:review_complete", module: "task", action: "review_complete", description: "Review and finalize completed tasks" },
  { code: "task:reopen", module: "task", action: "reopen", description: "Reopen completed tasks with a reason" },
  { code: "task:archive", module: "task", action: "archive", description: "Archive tasks without deletion" },
  { code: "milestone:manage", module: "milestone", action: "manage", description: "Create and manage project milestones" },

  // Attachments
  { code: "attachment:upload", module: "attachment", action: "upload", description: "Upload supporting documents" },
  { code: "attachment:download", module: "attachment", action: "download", description: "Download authorized documents" },
  { code: "attachment:delete", module: "attachment", action: "delete", description: "Soft-delete attachments" },

  // Reports & Confidentiality
  { code: "report:view", module: "report", action: "view", description: "View generated weekly management reports" },
  { code: "report:generate", module: "report", action: "generate", description: "Generate weekly management reports" },
  { code: "report:export", module: "report", action: "export", description: "Export reports to PDF, Excel, and Word" },
  { code: "report:schedule_manage", module: "report", action: "schedule_manage", description: "Configure scheduled weekly report generation" },
  { code: "confidential:manage_grants", module: "confidential", action: "manage_grants", description: "Manage explicit confidential access grants" },
];

const ALL_CODES = PERMISSIONS.map((p) => p.code);

const ROLE_DEFINITIONS: Array<{
  code: string;
  name: string;
  description: string;
  permissionCodes: string[];
}> = [
  {
    code: "SUPER_ADMIN",
    name: "Super Administrator",
    description: "Full governance across users, roles, security settings, audit logs, and all business modules.",
    permissionCodes: ALL_CODES,
  },
  {
    code: "ADMIN",
    name: "Administrator",
    description: "Operational administration for team accounts, templates, categories, and oversight.",
    permissionCodes: ALL_CODES,
  },
  {
    code: "PROJECT_MANAGER",
    name: "Project Manager",
    description: "Manages assigned surveys, team assignments, tasks, milestones, negotiations, and cost approvals.",
    permissionCodes: [
      "users:view",
      "survey:view",
      "survey:create",
      "survey:edit",
      "survey:assign",
      "survey:approve",
      "survey:export",
      "checklist_response:edit",
      "observation:view",
      "observation:create",
      "observation:edit",
      "observation:delete",
      "research:view",
      "research:create",
      "research:edit",
      "research:delete",
      "cost:view",
      "cost:create",
      "cost:edit",
      "cost:approve",
      "cost:export",
      "negotiation:view",
      "negotiation:create",
      "negotiation:edit",
      "negotiation:reply",
      "task:view",
      "task:create",
      "task:assign",
      "task:update_progress",
      "task:review_complete",
      "task:reopen",
      "task:archive",
      "milestone:manage",
      "attachment:upload",
      "attachment:download",
      "attachment:delete",
      "report:view",
      "report:generate",
      "report:export",
      "confidential:manage_grants",
    ],
  },
  {
    code: "SURVEY_MEMBER",
    name: "Survey Team Member",
    description: "Executes field inspections, checklists, observations, research findings, and assigned tasks.",
    permissionCodes: [
      "users:view",
      "survey:view",
      "survey:edit",
      "checklist_response:edit",
      "observation:view",
      "observation:create",
      "observation:edit",
      "research:view",
      "research:create",
      "research:edit",
      "cost:view",
      "negotiation:view",
      "negotiation:create",
      "negotiation:edit",
      "negotiation:reply",
      "task:view",
      "task:create",
      "task:update_progress",
      "attachment:upload",
      "attachment:download",
    ],
  },
  {
    code: "FINANCE_ANALYST",
    name: "Finance / Cost Analyst",
    description: "Manages cost estimations, categories, revisions, and commercial negotiation tracking.",
    permissionCodes: [
      "users:view",
      "survey:view",
      "survey:export",
      "observation:view",
      "observation:create",
      "observation:edit",
      "research:view",
      "research:create",
      "research:edit",
      "cost:view",
      "cost:create",
      "cost:edit",
      "cost:approve",
      "cost:category_manage",
      "cost:export",
      "negotiation:view",
      "negotiation:create",
      "negotiation:edit",
      "negotiation:reply",
      "task:view",
      "task:create",
      "task:update_progress",
      "attachment:upload",
      "attachment:download",
      "report:view",
      "report:generate",
      "report:export",
    ],
  },
  {
    code: "MANAGEMENT_VIEWER",
    name: "Management / Viewer",
    description: "Executive read-only oversight across authorized surveys, costs, negotiations, tasks, and weekly reports.",
    permissionCodes: [
      "users:view",
      "audit:view",
      "survey:view",
      "survey:export",
      "observation:view",
      "research:view",
      "cost:view",
      "cost:export",
      "negotiation:view",
      "task:view",
      "attachment:download",
      "report:view",
      "report:generate",
      "report:export",
    ],
  },
];

const DEFAULT_COST_CATEGORIES = [
  { code: "HALL_RENT", name: "Hall Rent", sortOrder: 1 },
  { code: "PARKING", name: "Parking", sortOrder: 2 },
  { code: "AUDIO_VIDEO", name: "Audio / Video", sortOrder: 3 },
  { code: "BIO_TOILETS", name: "Bio Toilets", sortOrder: 4 },
  { code: "UTILITIES", name: "Utilities", sortOrder: 5 },
  { code: "LOGISTICS", name: "Logistics", sortOrder: 6 },
  { code: "TRANSPORTATION", name: "Transportation", sortOrder: 7 },
  { code: "INFRASTRUCTURE", name: "Infrastructure", sortOrder: 8 },
  { code: "EQUIPMENT", name: "Equipment", sortOrder: 9 },
  { code: "INSTALLATION", name: "Installation", sortOrder: 10 },
  { code: "MAINTENANCE", name: "Maintenance", sortOrder: 11 },
  { code: "LABOUR", name: "Labour", sortOrder: 12 },
  { code: "PERMITS_LICENCES", name: "Permits and Licences", sortOrder: 13 },
  { code: "ADDITIONAL_COSTS", name: "Additional Costs", sortOrder: 14 },
  { code: "MISCELLANEOUS", name: "Miscellaneous", sortOrder: 15 },
];

const DEFAULT_SYSTEM_CONFIGS = [
  { key: "security.sessionIdleMinutes", value: 30, description: "Inactivity timeout before session expiration (minutes)" },
  { key: "security.sessionAbsoluteHours", value: 12, description: "Maximum session lifetime regardless of activity (hours)" },
  { key: "security.maxFailedLogins", value: 5, description: "Consecutive failed logins before temporary account lockout" },
  { key: "security.lockoutMinutes", value: 15, description: "Account lockout duration after exceeding max failed logins" },
  { key: "cost.defaultCurrency", value: "USD", description: "Default currency code for new cost estimates" },
  { key: "reminders.dueSoonDays", value: 2, description: "Default days before due date to send upcoming task reminder" },
  { key: "reminders.staleTaskDays", value: 5, description: "Days without update before flagging an active task as stale" },
];

async function main() {
  console.log("Seeding permissions...");
  const permMap = new Map<string, string>();

  for (const perm of PERMISSIONS) {
    const upserted = await prisma.permission.upsert({
      where: { code: perm.code },
      update: {
        module: perm.module,
        action: perm.action,
        description: perm.description,
      },
      create: perm,
    });
    permMap.set(upserted.code, upserted.id);
  }

  console.log("Seeding roles and role-permission mappings...");
  let superAdminRoleId = "";

  for (const roleDef of ROLE_DEFINITIONS) {
    const role = await prisma.role.upsert({
      where: { code: roleDef.code },
      update: {
        name: roleDef.name,
        description: roleDef.description,
        isSystem: true,
      },
      create: {
        code: roleDef.code,
        name: roleDef.name,
        description: roleDef.description,
        isSystem: true,
        isActive: true,
      },
    });

    if (role.code === "SUPER_ADMIN") {
      superAdminRoleId = role.id;
    }

    for (const code of roleDef.permissionCodes) {
      const permissionId = permMap.get(code);
      if (!permissionId) continue;
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId } },
        update: {},
        create: { roleId: role.id, permissionId },
      });
    }
  }

  console.log("Seeding default cost categories...");
  for (const cat of DEFAULT_COST_CATEGORIES) {
    await prisma.costCategory.upsert({
      where: { code: cat.code },
      update: { name: cat.name, sortOrder: cat.sortOrder, isSystem: true },
      create: { ...cat, isSystem: true, isActive: true },
    });
  }

  console.log("Seeding default system configuration...");
  for (const cfg of DEFAULT_SYSTEM_CONFIGS) {
    await prisma.systemConfig.upsert({
      where: { key: cfg.key },
      update: {},
      create: { key: cfg.key, value: cfg.value, description: cfg.description },
    });
  }

  const adminLoginId = process.env.BOOTSTRAP_ADMIN_LOGIN_ID || "ADMIN-001";
  const adminEmail = process.env.BOOTSTRAP_ADMIN_EMAIL || "admin@company.local";
  const adminName = process.env.BOOTSTRAP_ADMIN_NAME || "System Super Administrator";
  const adminPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD;

  const existingSuperAdmin = await prisma.userRole.findFirst({
    where: { roleId: superAdminRoleId },
  });

  if (!existingSuperAdmin) {
    if (!adminPassword || adminPassword.includes("CHANGE_ME")) {
      console.warn(
        "Skipping Super Admin creation: set BOOTSTRAP_ADMIN_PASSWORD in environment to seed the initial Super Administrator."
      );
    } else {
      const passwordHash = await hash(adminPassword, {
        algorithm: 2, // Argon2id
        memoryCost: 65536,
        timeCost: 3,
        parallelism: 1,
      });

      const user = await prisma.user.create({
        data: {
          loginId: adminLoginId,
          email: adminEmail,
          fullName: adminName,
          jobTitle: "Super Administrator",
          department: "Administration",
          passwordHash,
          isActive: true,
          mustChangePassword: true,
        },
      });

      await prisma.userRole.create({
        data: {
          userId: user.id,
          roleId: superAdminRoleId,
        },
      });

      await prisma.notificationPreference.create({
        data: { userId: user.id },
      });

      await prisma.activityLog.create({
        data: {
          userId: user.id,
          action: "SYSTEM_BOOTSTRAP_SUPER_ADMIN",
          entityType: "User",
          entityId: user.id,
          metadata: { loginId: user.loginId },
        },
      });

      console.log(`Seeded initial Super Administrator (${user.loginId}).`);
    }
  }

  console.log("Database seed completed.");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
