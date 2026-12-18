-- CreateEnum
CREATE TYPE "SubVenueType" AS ENUM ('INDOOR_HALL', 'EXHIBITION_HALL', 'OUTDOOR');

-- AlterTable
ALTER TABLE "Survey" ADD COLUMN "inspectionDetails" JSONB;

-- CreateTable
CREATE TABLE "VenueSubInspection" (
    "id" UUID NOT NULL,
    "surveyId" UUID NOT NULL,
    "name" VARCHAR(180) NOT NULL,
    "subVenueType" "SubVenueType" NOT NULL DEFAULT 'INDOOR_HALL',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isSelectedForEvent" BOOLEAN NOT NULL DEFAULT true,
    "usableAreaSqFt" DECIMAL(12,2),
    "seatingCapacity" INTEGER,
    "parkingCapacity" INTEGER,
    "quotedRentalInr" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "additionalCostInr" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "totalEstimatedCostInr" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "responses" JSONB NOT NULL DEFAULT '{}',
    "inspectedById" UUID,
    "inspectedAt" TIMESTAMP(3),
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VenueSubInspection_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "VenueSubInspection_surveyId_deletedAt_sortOrder_idx" ON "VenueSubInspection"("surveyId", "deletedAt", "sortOrder");

-- AddForeignKey
ALTER TABLE "VenueSubInspection" ADD CONSTRAINT "VenueSubInspection_surveyId_fkey" FOREIGN KEY ("surveyId") REFERENCES "Survey"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VenueSubInspection" ADD CONSTRAINT "VenueSubInspection_inspectedById_fkey" FOREIGN KEY ("inspectedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
