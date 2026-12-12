-- Add new enum values to ConfidentialEntityType
ALTER TYPE "ConfidentialEntityType" ADD VALUE IF NOT EXISTS 'HOTEL';
ALTER TYPE "ConfidentialEntityType" ADD VALUE IF NOT EXISTS 'EVENT_ACTIVITY';

-- Create new enums for Kochi Event Venues, Hotels & Activities
CREATE TYPE "VenueType" AS ENUM ('INDOOR', 'OUTDOOR', 'HYBRID');

CREATE TYPE "HotelCategory" AS ENUM (
  'FIVE_STAR',
  'FOUR_STAR',
  'THREE_STAR',
  'RESORT',
  'SERVICE_APARTMENT',
  'BUDGET'
);

CREATE TYPE "HotelStatus" AS ENUM (
  'SHORTLISTED',
  'SITE_VISITED',
  'PROPOSAL_RECEIVED',
  'NEGOTIATING',
  'BLOCKED',
  'CONFIRMED',
  'REJECTED'
);

CREATE TYPE "ActivityType" AS ENUM (
  'TOURIST_ATTRACTION',
  'CULTURAL_PROGRAM',
  'EXCURSION',
  'TRANSPORT_SHUTTLE',
  'DINING_GALA',
  'VIP_HOSPITALITY',
  'WELLNESS_LEISURE',
  'OTHER'
);

CREATE TYPE "ActivityStatus" AS ENUM (
  'PLANNED',
  'VENDOR_CONTACTED',
  'CONFIRMED',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED'
);

-- Extend Survey with Indoor/Outdoor Venue & Capacity fields
ALTER TABLE "Survey"
  ADD COLUMN "venueType" "VenueType" NOT NULL DEFAULT 'INDOOR',
  ADD COLUMN "seatingCapacity" INTEGER,
  ADD COLUMN "parkingCapacity" INTEGER,
  ADD COLUMN "distanceFromAirportKm" DECIMAL(6,2);

-- Create Hotel table for 8,000-attendee accommodation planning
CREATE TABLE "Hotel" (
  "id" UUID NOT NULL,
  "name" VARCHAR(200) NOT NULL,
  "category" "HotelCategory" NOT NULL DEFAULT 'FOUR_STAR',
  "area" VARCHAR(150) NOT NULL,
  "address" VARCHAR(300) NOT NULL,
  "distanceToVenueKm" DECIMAL(6,2),
  "totalRooms" INTEGER NOT NULL DEFAULT 0,
  "blockedRooms" INTEGER NOT NULL DEFAULT 0,
  "guestsPerRoom" INTEGER NOT NULL DEFAULT 2,
  "nights" INTEGER NOT NULL DEFAULT 3,
  "ratePerNight" DECIMAL(18,2) NOT NULL DEFAULT 0,
  "gstPercent" DECIMAL(5,2) NOT NULL DEFAULT 12,
  "currency" VARCHAR(10) NOT NULL DEFAULT 'INR',
  "mealPlan" VARCHAR(64) NOT NULL DEFAULT 'CP (Breakfast Included)',
  "checkInDate" TIMESTAMP(3),
  "checkOutDate" TIMESTAMP(3),
  "contactPerson" VARCHAR(150),
  "contactPhone" VARCHAR(64),
  "contactEmail" VARCHAR(255),
  "status" "HotelStatus" NOT NULL DEFAULT 'SHORTLISTED',
  "notes" TEXT,
  "confidentiality" "ConfidentialityLevel" NOT NULL DEFAULT 'INTERNAL',
  "createdById" UUID NOT NULL,
  "deletedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "Hotel_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Hotel_status_deletedAt_idx" ON "Hotel"("status", "deletedAt");
CREATE INDEX "Hotel_area_category_idx" ON "Hotel"("area", "category");

ALTER TABLE "Hotel"
  ADD CONSTRAINT "Hotel_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Create EventActivity table for Tourist Attractions & Attendee Coordination
CREATE TABLE "EventActivity" (
  "id" UUID NOT NULL,
  "title" VARCHAR(200) NOT NULL,
  "activityType" "ActivityType" NOT NULL DEFAULT 'TOURIST_ATTRACTION',
  "location" VARCHAR(200) NOT NULL,
  "description" TEXT,
  "scheduledDate" TIMESTAMP(3),
  "timeSlot" VARCHAR(80),
  "capacity" INTEGER NOT NULL DEFAULT 100,
  "expectedAttendees" INTEGER NOT NULL DEFAULT 0,
  "vendorName" VARCHAR(180),
  "vendorContact" VARCHAR(150),
  "estimatedCost" DECIMAL(18,2) NOT NULL DEFAULT 0,
  "currency" VARCHAR(10) NOT NULL DEFAULT 'INR',
  "transportRequired" BOOLEAN NOT NULL DEFAULT true,
  "transportNotes" TEXT,
  "coordinatorId" UUID,
  "status" "ActivityStatus" NOT NULL DEFAULT 'PLANNED',
  "confidentiality" "ConfidentialityLevel" NOT NULL DEFAULT 'INTERNAL',
  "createdById" UUID NOT NULL,
  "deletedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "EventActivity_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "EventActivity_status_activityType_deletedAt_idx" ON "EventActivity"("status", "activityType", "deletedAt");
CREATE INDEX "EventActivity_scheduledDate_idx" ON "EventActivity"("scheduledDate");

ALTER TABLE "EventActivity"
  ADD CONSTRAINT "EventActivity_coordinatorId_fkey"
  FOREIGN KEY ("coordinatorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "EventActivity"
  ADD CONSTRAINT "EventActivity_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
