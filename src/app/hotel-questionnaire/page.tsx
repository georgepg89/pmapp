import type { Metadata } from "next";
import { prisma } from "@/lib/db/prisma";
import { verifyHotelQuestionnaireToken } from "@/lib/hotels/questionnaire-token";
import type { VenueGeneralDetails } from "@/modules/surveys/sub-venue-spec";
import { HotelQuestionnaireClient } from "./questionnaire-client";

export const metadata: Metadata = {
  title: "Hotel RFP & Room Block Questionnaire",
  description: "Online Hotel RFP and flat room block questionnaire for shortlisted hotels.",
};

export const dynamic = "force-dynamic";

function extractDateWindowLabels(details: VenueGeneralDetails | null | undefined): string[] {
  if (!details) return [];
  const results: string[] = [];
  if (Array.isArray(details.availableDateRanges)) {
    for (const r of details.availableDateRanges) {
      const from = (r.from ?? "").trim();
      const to = (r.to ?? "").trim();
      if (from && to) results.push(`${from} to ${to}`);
      else if (from) results.push(from);
      else if (to) results.push(to);
    }
  }
  if (results.length === 0 && (details.availableDateFrom || details.availableDateTo)) {
    const from = (details.availableDateFrom ?? "").trim();
    const to = (details.availableDateTo ?? "").trim();
    if (from && to) results.push(`${from} to ${to}`);
    else if (from) results.push(from);
  }
  return results;
}

export default async function HotelQuestionnairePage({
  searchParams,
}: {
  searchParams: Promise<{ h?: string; sig?: string }>;
}) {
  const sp = await searchParams;
  const hotelId = sp.h?.trim() ?? "";
  const sig = sp.sig?.trim() ?? "";

  let prefill: {
    hotelId: string;
    sig: string;
    hotelName: string;
    address: string;
    hotelType: "BUDGET" | "THREE_STAR" | "FOUR_STAR" | "FIVE_STAR";
  } | null = null;
  let invalidLink = false;
  const dateWindowSet = new Set<string>();

  if (hotelId) {
    if (verifyHotelQuestionnaireToken(hotelId, sig)) {
      const hotel = await prisma.hotel.findFirst({
        where: { id: hotelId, deletedAt: null },
        select: {
          id: true,
          name: true,
          address: true,
          category: true,
          survey: { select: { inspectionDetails: true } },
          venueLinks: {
            select: { survey: { select: { inspectionDetails: true } } },
          },
        },
      });
      if (hotel) {
        const mappedType =
          hotel.category === "BUDGET" ||
          hotel.category === "THREE_STAR" ||
          hotel.category === "FOUR_STAR" ||
          hotel.category === "FIVE_STAR"
            ? hotel.category
            : "FOUR_STAR";
        prefill = {
          hotelId: hotel.id,
          sig,
          hotelName: hotel.name,
          address: hotel.address,
          hotelType: mappedType,
        };
        for (const label of extractDateWindowLabels(
          hotel.survey?.inspectionDetails as VenueGeneralDetails | null
        )) {
          dateWindowSet.add(label);
        }
        for (const link of hotel.venueLinks) {
          for (const label of extractDateWindowLabels(
            link.survey.inspectionDetails as VenueGeneralDetails | null
          )) {
            dateWindowSet.add(label);
          }
        }
      } else {
        invalidLink = true;
      }
    } else {
      invalidLink = true;
    }
  }

  // If no venue-specific windows were found, check SystemConfig or active venues' available dates
  if (dateWindowSet.size === 0 && !invalidLink) {
    const [configRow, surveys] = await Promise.all([
      prisma.systemConfig.findUnique({ where: { key: "hotel_date_window_options" } }),
      prisma.survey.findMany({
        where: { deletedAt: null },
        select: { inspectionDetails: true },
        take: 15,
      }),
    ]);

    if (configRow && Array.isArray(configRow.value)) {
      for (const item of configRow.value) {
        if (typeof item === "string" && item.trim()) dateWindowSet.add(item.trim());
      }
    }
    for (const s of surveys) {
      for (const label of extractDateWindowLabels(
        s.inspectionDetails as VenueGeneralDetails | null
      )) {
        dateWindowSet.add(label);
      }
    }
  }

  return (
    <HotelQuestionnaireClient
      prefill={prefill}
      invalidLink={invalidLink}
      dateWindowOptions={Array.from(dateWindowSet)}
    />
  );
}
