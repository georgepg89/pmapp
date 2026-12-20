-- CreateTable
CREATE TABLE "ScheduleComment" (
    "id" UUID NOT NULL,
    "scheduleId" UUID NOT NULL,
    "authorId" UUID NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ScheduleComment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ScheduleComment_scheduleId_createdAt_idx" ON "ScheduleComment"("scheduleId", "createdAt");

-- AddForeignKey
ALTER TABLE "ScheduleComment" ADD CONSTRAINT "ScheduleComment_scheduleId_fkey" FOREIGN KEY ("scheduleId") REFERENCES "TeamScheduleEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScheduleComment" ADD CONSTRAINT "ScheduleComment_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
