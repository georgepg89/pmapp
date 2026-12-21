-- CreateTable
CREATE TABLE "HotelVenueLink" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "hotelId" UUID NOT NULL,
    "surveyId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HotelVenueLink_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "HotelVenueLink_surveyId_idx" ON "HotelVenueLink"("surveyId");

-- CreateIndex
CREATE UNIQUE INDEX "HotelVenueLink_hotelId_surveyId_key" ON "HotelVenueLink"("hotelId", "surveyId");

-- AddForeignKey
ALTER TABLE "HotelVenueLink" ADD CONSTRAINT "HotelVenueLink_hotelId_fkey" FOREIGN KEY ("hotelId") REFERENCES "Hotel"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HotelVenueLink" ADD CONSTRAINT "HotelVenueLink_surveyId_fkey" FOREIGN KEY ("surveyId") REFERENCES "Survey"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill existing single-venue Hotel links into HotelVenueLink
INSERT INTO "HotelVenueLink" ("id", "hotelId", "surveyId")
SELECT gen_random_uuid(), "id", "surveyId"
FROM "Hotel"
WHERE "surveyId" IS NOT NULL
ON CONFLICT ("hotelId", "surveyId") DO NOTHING;
