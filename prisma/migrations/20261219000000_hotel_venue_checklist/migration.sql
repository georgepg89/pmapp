-- AlterTable
ALTER TABLE "Hotel"
ADD COLUMN "surveyId" UUID,
ADD COLUMN "travelTimeMinutes" INTEGER,
ADD COLUMN "inspectionResponses" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN "inspectedById" UUID,
ADD COLUMN "inspectedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "Hotel_surveyId_deletedAt_idx" ON "Hotel"("surveyId", "deletedAt");

-- AddForeignKey
ALTER TABLE "Hotel" ADD CONSTRAINT "Hotel_surveyId_fkey" FOREIGN KEY ("surveyId") REFERENCES "Survey"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Hotel" ADD CONSTRAINT "Hotel_inspectedById_fkey" FOREIGN KEY ("inspectedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
