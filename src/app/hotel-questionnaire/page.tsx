import type { Metadata } from "next";
import { prisma } from "@/lib/db/prisma";
import { verifyHotelQuestionnaireToken } from "@/lib/hotels/questionnaire-token";
import { HotelQuestionnaireClient } from "./questionnaire-client";

export const metadata: Metadata = {
  title: "JW Event Room Block Questionnaire for Hotel",
  description: "Online room block and facility questionnaire for shortlisted hotels.",
};

export const dynamic = "force-dynamic";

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

  if (hotelId) {
    if (verifyHotelQuestionnaireToken(hotelId, sig)) {
      const hotel = await prisma.hotel.findFirst({
        where: { id: hotelId, deletedAt: null },
        select: { id: true, name: true, address: true, category: true },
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
      } else {
        invalidLink = true;
      }
    } else {
      invalidLink = true;
    }
  }

  return <HotelQuestionnaireClient prefill={prefill} invalidLink={invalidLink} />;
}
