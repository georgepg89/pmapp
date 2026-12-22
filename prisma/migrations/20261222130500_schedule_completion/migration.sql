-- AlterTable
ALTER TABLE "TeamScheduleEntry"
  ADD COLUMN "completedAt" TIMESTAMP(3),
  ADD COLUMN "completedById" UUID,
  ADD COLUMN "followUpNotes" TEXT;

-- AddForeignKey
ALTER TABLE "TeamScheduleEntry"
  ADD CONSTRAINT "TeamScheduleEntry_completedById_fkey"
  FOREIGN KEY ("completedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
