-- CreateEnum
CREATE TYPE "ScheduleEntryType" AS ENUM ('APPOINTMENT', 'SITE_VISIT', 'HOTEL_VISIT', 'CALL_MEETING', 'WORK_SCHEDULE');

-- CreateEnum
CREATE TYPE "InviteResponseStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED');

-- CreateTable
CREATE TABLE "TeamScheduleEntry" (
    "id" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "entryType" "ScheduleEntryType" NOT NULL DEFAULT 'APPOINTMENT',
    "location" VARCHAR(250) NOT NULL,
    "startAt" TIMESTAMP(3) NOT NULL,
    "endAt" TIMESTAMP(3),
    "notes" TEXT,
    "surveyId" UUID,
    "createdById" UUID NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TeamScheduleEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ScheduleParticipant" (
    "id" UUID NOT NULL,
    "scheduleId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "responseStatus" "InviteResponseStatus" NOT NULL DEFAULT 'PENDING',
    "responseNote" VARCHAR(300),
    "respondedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ScheduleParticipant_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TeamScheduleEntry_startAt_deletedAt_idx" ON "TeamScheduleEntry"("startAt", "deletedAt");

-- CreateIndex
CREATE INDEX "TeamScheduleEntry_createdById_deletedAt_idx" ON "TeamScheduleEntry"("createdById", "deletedAt");

-- CreateIndex
CREATE INDEX "ScheduleParticipant_userId_responseStatus_idx" ON "ScheduleParticipant"("userId", "responseStatus");

-- CreateIndex
CREATE UNIQUE INDEX "ScheduleParticipant_scheduleId_userId_key" ON "ScheduleParticipant"("scheduleId", "userId");

-- AddForeignKey
ALTER TABLE "TeamScheduleEntry" ADD CONSTRAINT "TeamScheduleEntry_surveyId_fkey" FOREIGN KEY ("surveyId") REFERENCES "Survey"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamScheduleEntry" ADD CONSTRAINT "TeamScheduleEntry_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScheduleParticipant" ADD CONSTRAINT "ScheduleParticipant_scheduleId_fkey" FOREIGN KEY ("scheduleId") REFERENCES "TeamScheduleEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScheduleParticipant" ADD CONSTRAINT "ScheduleParticipant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
