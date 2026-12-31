import { parseDigitsNumber } from "@/modules/surveys/sub-venue-spec";

export const HOTEL_TYPE_OPTIONS = [
  { code: "BUDGET", label: "Standard" },
  { code: "THREE_STAR", label: "3-Star" },
  { code: "FOUR_STAR", label: "4-Star" },
  { code: "FIVE_STAR", label: "5-Star" },
] as const;

export function formatHotelTypeLabel(category: string): string {
  switch (category) {
    case "BUDGET":
      return "Standard";
    case "THREE_STAR":
      return "3-Star";
    case "FOUR_STAR":
      return "4-Star";
    case "FIVE_STAR":
      return "5-Star";
    case "RESORT":
      return "Resort";
    case "SERVICE_APARTMENT":
      return "Service Apt";
    default:
      return category.replace(/_/g, " ");
  }
}

export interface VenueDistanceEntry {
  surveyId: string;
  venueName: string;
  distanceKm: string;
  transportMode: string;
  travelTimeMinutes: string;
  comment: string;
}

export const TRANSPORT_MODE_OPTIONS = [
  "Walking Distance to Venue",
  "Event Bus / Shuttle + Cab + Auto",
  "Cab / Auto + Kochi Metro Nearby",
  "Cab / Private Vehicle / Shuttle Bus Only",
];

export interface HotelAnswerEntry {
  value?: string | number | null;
  secondaryValue?: string | number | null; // e.g. Offered Price (₹) paired with Online Price (₹), or Available To Date paired with From Date
  ranges?: Array<{ from: string; to: string }> | null;
  venueDistances?: VenueDistanceEntry[] | null;
  comment?: string | null;
}

export type HotelChecklistResponsesMap = Record<string, HotelAnswerEntry | undefined>;

export type HotelQuestionInputType =
  | "datetime"
  | "daterange"
  | "venue_select"
  | "venue_distances"
  | "dropdown"
  | "number"
  | "inr_pair"
  | "multiselect"
  | "text";

export interface HotelQuestion {
  key: string;
  label: string;
  helperText?: string;
  inputType: HotelQuestionInputType;
  options?: string[];
  unit?: string;
  placeholder?: string;
  primaryLabel?: string;
  secondaryLabel?: string;
  allowComment?: boolean;
}

export interface HotelChecklistSection {
  id: string;
  title: string;
  description: string;
  questions: HotelQuestion[];
}

export const HOTEL_CHECKLIST_SECTIONS: HotelChecklistSection[] = [
  {
    id: "hotel_details",
    title: "1. Hotel Visit & Contact Details",
    description: "Date & time of visit, person contacted, responsiveness, decision-maker status, and available dates.",
    questions: [
      {
        key: "visitDateTime",
        label: "Date and time of visit (IST)",
        inputType: "datetime",
        allowComment: false,
      },
      {
        key: "contactPersonName",
        label: "Name and designation of the person contacted",
        inputType: "text",
        placeholder: "e.g. Ms. Anitha Nair — Sales Manager (Phone in comments)",
        allowComment: true,
      },
      {
        key: "teamResponsiveness",
        label: "Hotel / event management team's responsiveness and cooperation",
        inputType: "dropdown",
        options: [
          "Excellent — Very Cooperative & Proactive",
          "Good — Cooperative",
          "Fair — Slow / Needs Follow-Up",
          "Poor — Uncooperative",
        ],
        allowComment: true,
      },
      {
        key: "decisionMakerStatus",
        label: "Is the person contacted the hotel manager or authorised decision-maker? Is a senior meeting required?",
        inputType: "dropdown",
        options: [
          "Yes — Authorised Decision-Maker",
          "Hotel Manager — Senior Approval Needed for Final Discount",
          "Coordinator / Sales Only — Senior Decision-Maker Meeting Required",
        ],
        allowComment: true,
      },
      {
        key: "availableStayDates",
        label: "Which dates are available for the stay?",
        inputType: "daterange",
        primaryLabel: "Available From",
        secondaryLabel: "Available To",
        allowComment: true,
      },
    ],
  },
  {
    id: "location_transport",
    title: "2. Location & Transport to Proposed Venue",
    description: "Distance in km, transport modes, travel time in minutes, and nearby competing hotels.",
    questions: [
      {
        key: "primaryDistanceVenue",
        label: "Proposed venue",
        helperText: "Select which venue the distance, transport, and travel time below belong to.",
        inputType: "venue_select",
        allowComment: false,
      },
      {
        key: "distanceKm",
        label: "Distance from the proposed venue (in kilometres)",
        inputType: "number",
        unit: "km",
        placeholder: "e.g. 4.5",
        allowComment: true,
      },
      {
        key: "transportModes",
        label: "Modes of transportation available",
        inputType: "dropdown",
        options: TRANSPORT_MODE_OPTIONS,
        allowComment: true,
      },
      {
        key: "travelTimeMinutes",
        label: "Travel time to reach the venue from the hotel (in minutes)",
        inputType: "number",
        unit: "minutes",
        placeholder: "e.g. 15",
        allowComment: true,
      },
      {
        key: "additionalVenueDistances",
        label: "Additional Venues — Distance, Transport & Travel Time",
        helperText:
          "Use + Add Venue to record distance, transport mode, and travel time for other venues linked to this hotel.",
        inputType: "venue_distances",
        allowComment: false,
      },
      {
        key: "nearbyHotels",
        label: "Are any nearby hotels under consideration? (Give names and distances)",
        inputType: "text",
        placeholder: "e.g. Taj Malabar (1.2 km), Holiday Inn (2.5 km)",
        allowComment: true,
      },
    ],
  },
  {
    id: "checkin_inventory",
    title: "3. Check-In, Check-Out & Room Inventory (7-Night Min. / Flat Room Block)",
    description: "Room counts, flat room block inventory, per-night rates in Indian Rupees (₹), and applicable GST %.",
    questions: [
      {
        key: "checkInTime",
        label: "What is the check-in time? Is it flexible?",
        inputType: "dropdown",
        options: [
          "12:00 PM — Flexible (Early Check-in Possible)",
          "12:00 PM — Strict",
          "2:00 PM — Flexible (Early Check-in Possible)",
          "2:00 PM — Strict",
          "3:00 PM — Flexible / Strict (Note in comments)",
        ],
        allowComment: true,
      },
      {
        key: "checkOutTime",
        label: "What is the check-out time? Is it flexible?",
        inputType: "dropdown",
        options: [
          "11:00 AM — Flexible (Late Check-out Possible)",
          "11:00 AM — Strict",
          "12:00 PM — Flexible (Late Check-out Possible)",
          "12:00 PM — Strict",
        ],
        allowComment: true,
      },
      {
        key: "totalRoomsAvailable",
        label: "How many rooms are available in total?",
        inputType: "number",
        unit: "rooms",
        placeholder: "e.g. 150",
        allowComment: true,
      },
      {
        key: "singleRoomsAvailable",
        label: "How many single rooms are available? (note room size in sq. ft. in comments)",
        inputType: "number",
        unit: "rooms",
        placeholder: "e.g. 40",
        allowComment: true,
      },
      {
        key: "singleRoomsBlockable",
        label: "How many single rooms can be blocked for us (flat room block)?",
        inputType: "number",
        unit: "rooms",
        placeholder: "e.g. 25",
        allowComment: true,
      },
      {
        key: "singleRoomPricesInr",
        label: "Single Occupancy Room Tariff — Online vs Offered (₹ / Night)",
        inputType: "inr_pair",
        primaryLabel: "Online Tariff (₹ / Night)",
        secondaryLabel: "Offered Tariff (₹ / Night)",
        allowComment: true,
      },
      {
        key: "singleRoomGstPercent",
        label: "Single Occupancy Room — Applicable GST (%)",
        inputType: "number",
        unit: "%",
        placeholder: "e.g. 12 or 18",
        allowComment: true,
      },
      {
        key: "doubleRoomsAvailable",
        label: "How many double rooms are available? (note room size in sq. ft. in comments)",
        inputType: "number",
        unit: "rooms",
        placeholder: "e.g. 100",
        allowComment: true,
      },
      {
        key: "doubleRoomsBlockable",
        label: "How many double rooms can be blocked for us (flat room block)?",
        inputType: "number",
        unit: "rooms",
        placeholder: "e.g. 60",
        allowComment: true,
      },
      {
        key: "doubleRoomPricesInr",
        label: "Double Room Tariff (2 Guests / Double Occupancy) — Online vs Offered (₹ / Night)",
        inputType: "inr_pair",
        primaryLabel: "Online Tariff (₹ / Night)",
        secondaryLabel: "Offered Tariff (₹ / Night)",
        allowComment: true,
      },
      {
        key: "doubleRoomGstPercent",
        label: "Double Room — Applicable GST (%)",
        inputType: "number",
        unit: "%",
        placeholder: "e.g. 12 or 18",
        allowComment: true,
      },
      {
        key: "familyRoomsAvailable",
        label: "How many family rooms are available? (note room size in sq. ft. in comments)",
        inputType: "number",
        unit: "rooms",
        placeholder: "e.g. 25",
        allowComment: true,
      },
      {
        key: "familyRoomsBlockable",
        label: "How many family rooms can be blocked for us (flat room block)?",
        inputType: "number",
        unit: "rooms",
        placeholder: "e.g. 15",
        allowComment: true,
      },
      {
        key: "familyRoomPricesInr",
        label: "Family Room Tariff — Online vs Offered (₹ / Night)",
        inputType: "inr_pair",
        primaryLabel: "Online Tariff (₹ / Night)",
        secondaryLabel: "Offered Tariff (₹ / Night)",
        allowComment: true,
      },
      {
        key: "familyRoomGstPercent",
        label: "Family Room — Applicable GST (%)",
        inputType: "number",
        unit: "%",
        placeholder: "e.g. 12 or 18",
        allowComment: true,
      },
      {
        key: "suitesAvailable",
        label: "How many suites are available? (note suite size in sq. ft. in comments)",
        inputType: "number",
        unit: "suites",
        placeholder: "e.g. 10",
        allowComment: true,
      },
      {
        key: "suitesBlockable",
        label: "How many suites can be blocked for us (flat room block)?",
        inputType: "number",
        unit: "suites",
        placeholder: "e.g. 5",
        allowComment: true,
      },
      {
        key: "suitePricesInr",
        label: "Suite Tariff — Online vs Offered (₹ / Night)",
        inputType: "inr_pair",
        primaryLabel: "Online Tariff (₹ / Night)",
        secondaryLabel: "Offered Tariff (₹ / Night)",
        allowComment: true,
      },
      {
        key: "suiteGstPercent",
        label: "Suite — Applicable GST (%)",
        inputType: "number",
        unit: "%",
        placeholder: "e.g. 18",
        allowComment: true,
      },
      {
        key: "maxGuestsPerRoom",
        label: "What is the maximum number of guests permitted per room?",
        inputType: "number",
        unit: "Guests",
        placeholder: "e.g. 3",
        allowComment: true,
      },
      {
        key: "extraBedsAvailable",
        label: "Are extra beds available?",
        inputType: "dropdown",
        options: ["Yes", "No"],
        allowComment: true,
      },
      {
        key: "extraBedChargeInr",
        label: "If yes, what is the additional charge per extra bed per night?",
        inputType: "number",
        unit: "₹ / night",
        placeholder: "e.g. 1500",
        allowComment: true,
      },
      {
        key: "connectingRoomsAvailable",
        label: "Are connecting rooms available?",
        inputType: "dropdown",
        options: ["Yes", "No"],
        allowComment: true,
      },
      {
        key: "connectingRoomPairsCount",
        label: "If yes, how many connecting room pairs are available?",
        inputType: "number",
        unit: "pairs",
        placeholder: "e.g. 12",
        allowComment: true,
      },
    ],
  },
  {
    id: "room_condition",
    title: "4. Room Condition & Housekeeping",
    description: "Quality ratings for rooms, toilets, housekeeping, and hygiene/noise checks.",
    questions: [
      {
        key: "roomQuality",
        label: "Quality of the rooms",
        inputType: "dropdown",
        options: ["Excellent", "Good", "Average", "Poor"],
        allowComment: true,
      },
      {
        key: "toiletQuality",
        label: "Quality of the toilets",
        inputType: "dropdown",
        options: ["Excellent", "Good", "Average", "Poor"],
        allowComment: true,
      },
      {
        key: "housekeepingQuality",
        label: "Housekeeping rating",
        inputType: "dropdown",
        options: ["Excellent", "Good", "Average", "Poor"],
        allowComment: true,
      },
      {
        key: "roomConcerns",
        label: "Any unpleasant smell, fungus, surrounding noise or other concern in the rooms?",
        inputType: "dropdown",
        options: [
          "No Concerns — Clean, Fresh & Quiet",
          "Minor Traffic / Surrounding Noise",
          "Yes — Smell / Dampness / Fungus / Noise Concern (Explain in comments)",
        ],
        allowComment: true,
      },
    ],
  },
  {
    id: "dining_facilities",
    title: "5. Dining & Hotel Facilities",
    description: "Restaurant, complimentary breakfast, bus parking, lobby meeting rooms, welcome desk, and pool.",
    questions: [
      {
        key: "restaurantAvailable",
        label: "Is a regular restaurant available in the hotel?",
        inputType: "dropdown",
        options: ["Yes", "No"],
        allowComment: true,
      },
      {
        key: "breakfastIncluded",
        label: "Is complimentary daily breakfast included for every delegate? (Specify type in comments)",
        inputType: "dropdown",
        options: [
          "Yes — Buffet Breakfast Included",
          "Yes — Fixed / Continental Breakfast Included",
          "No — Breakfast Charged Extra",
        ],
        allowComment: true,
      },
      {
        key: "busParkingAvailable",
        label: "Is there sufficient space for a bus staging/parking area outside the hotel and/or public transit access?",
        inputType: "dropdown",
        options: [
          "Yes — Dedicated Bus Parking Space",
          "Yes — Bus Drop-Off / Nearby Parking Only",
          "No — Buses Cannot Access Easily",
        ],
        allowComment: true,
      },
      {
        key: "meetingRoomsLobby",
        label: "Will a designated meeting room be available to organize volunteers and delegate groups near/in the lobby?",
        inputType: "dropdown",
        options: [
          "Yes — Complimentary",
          "Yes — Chargeable (Note rate in comments)",
          "No",
        ],
        allowComment: true,
      },
      {
        key: "welcomeDeskLobby",
        label: "Will space be available for a welcome desk in the lobby to greet and assist delegates?",
        inputType: "dropdown",
        options: [
          "Yes — Complimentary",
          "Yes — Subject to Hotel Approval",
          "No",
        ],
        allowComment: true,
      },
      {
        key: "swimmingPoolAvailable",
        label: "Is a swimming pool available?",
        inputType: "dropdown",
        options: ["Yes", "No"],
        allowComment: true,
      },
    ],
  },
  {
    id: "payment_booking_photos",
    title: "6. Commercial & Room Block Terms (Fact Sheet Alignment), Payment & Photos",
    description: "7-night flat room block, 1:20 complimentary ratio, 10% commission, meeting planner points, 8–12 month advance online booking, payment modes, and photos.",
    questions: [
      {
        key: "flatRoomBlock7Nights",
        label: "Can you provide a flat room block for a 7-night minimum (up to 10+ nights) at competitive commissioned rates?",
        inputType: "dropdown",
        options: ["Yes", "No"],
        allowComment: true,
      },
      {
        key: "complimentaryRatio1to20",
        label: "Can you provide 1 complimentary room night per 20 room nights booked (1:20 ratio or better)?",
        inputType: "dropdown",
        options: ["Yes", "No"],
        allowComment: true,
      },
      {
        key: "commission10PercentOffer",
        label: "Can you offer a 10% commission (or better) on all delegate room revenue booked in the block?",
        inputType: "dropdown",
        options: ["Yes", "No"],
        allowComment: true,
      },
      {
        key: "meetingPlannerPoints",
        label: "Are meeting planner points awarded on the room block per your hotel's planner policy?",
        inputType: "dropdown",
        options: ["Yes", "No"],
        allowComment: true,
      },
      {
        key: "advanceOnlineBooking8to12Months",
        label: "Can reservations be booked 8–12 months in advance via an online booking link/code with a 1-night deposit guarantee?",
        inputType: "dropdown",
        options: ["Yes", "No"],
        allowComment: true,
      },
      {
        key: "dateWindowOption1",
        label: "Date Window Preference — Option 1 (1st Choice — Highest Inventory / Lowest Price)",
        inputType: "text",
        placeholder: "e.g. 2028-01-12 to 2028-01-19",
        allowComment: true,
      },
      {
        key: "dateWindowOption2",
        label: "Date Window Preference — Option 2 (2nd Choice)",
        inputType: "text",
        placeholder: "e.g. 2028-01-19 to 2028-01-26",
        allowComment: true,
      },
      {
        key: "dateWindowOption3",
        label: "Date Window Preference — Option 3 (3rd Choice)",
        inputType: "text",
        placeholder: "e.g. 2028-02-02 to 2028-02-09",
        allowComment: true,
      },
      {
        key: "dateWindowOption4",
        label: "Date Window Preference — Option 4 (4th Choice)",
        inputType: "text",
        placeholder: "e.g. 2028-02-09 to 2028-02-16",
        allowComment: true,
      },
      {
        key: "paymentMethods",
        label: "Payment methods accepted",
        inputType: "multiselect",
        options: [
          "Debit Card",
          "Credit Card",
          "GPay / UPI",
          "International Cards",
          "Bank Transfer / NEFT",
        ],
        allowComment: true,
      },
      {
        key: "advanceBookingPeriod",
        label: "Longest advance booking period the hotel can offer",
        inputType: "dropdown",
        options: [
          "Up to 1 Month",
          "2–3 Months",
          "4–6 Months",
          "6–12 Months",
          "More than 12 Months",
        ],
        allowComment: true,
      },
      {
        key: "minPaymentDays",
        label: "Minimum days / advance payment required for the booking",
        inputType: "dropdown",
        options: [
          "1 Night / Day Minimum",
          "2 Nights Minimum",
          "3 Nights Minimum",
          "25%–50% Token Advance (Note terms in comments)",
        ],
        allowComment: true,
      },
      {
        key: "complimentaryRooms",
        label: "How many complimentary rooms are offered?",
        inputType: "number",
        unit: "rooms",
        placeholder: "e.g. 2 (or note ratio like 1 per 20 rooms)",
        allowComment: true,
      },
      {
        key: "commissionRate",
        label: "Commission rate offered per room (₹ or %)",
        inputType: "text",
        placeholder: "e.g. 10% or ₹500 per room",
        allowComment: true,
      },
      {
        key: "photographsTaken",
        label: "Have sufficient photographs been taken for reference?",
        inputType: "dropdown",
        options: ["Yes — Complete Photos Taken", "Partial — More Needed", "No — Pending"],
        allowComment: true,
      },
    ],
  },
];

export interface HotelChecklistSummary {
  answeredCount: number;
  totalQuestions: number;
  distanceKm: number | null;
  travelTimeMinutes: number | null;
  totalRoomsAvailable: number;
  singleBlockable: number;
  doubleBlockable: number;
  familyBlockable: number;
  suiteBlockable: number;
  totalBlockableRooms: number;
  singleOnlineInr: number;
  singleOfferedInr: number;
  singleGstPercent: string;
  doubleOnlineInr: number;
  doubleOfferedInr: number;
  doubleGstPercent: string;
  familyOnlineInr: number;
  familyOfferedInr: number;
  familyGstPercent: string;
  suiteOnlineInr: number;
  suiteOfferedInr: number;
  suiteGstPercent: string;
  estimatedPerNightInr: number;
  roomQuality: string;
  toiletQuality: string;
  housekeepingQuality: string;
  breakfastIncluded: string;
  busParking: string;
  welcomeDesk: string;
  complimentaryRooms: number;
  commissionRate: string;
  contactPersonName: string;
  availableStayLabel: string;
}

export function computeHotelChecklistSummary(
  responses: HotelChecklistResponsesMap | null | undefined
): HotelChecklistSummary {
  const safe = responses ?? {};
  let answeredCount = 0;
  let totalQuestions = 0;

  for (const sec of HOTEL_CHECKLIST_SECTIONS) {
    for (const q of sec.questions) {
      totalQuestions += 1;
      const entry = safe[q.key];
      const hasPrimary =
        entry?.value !== undefined &&
        entry?.value !== null &&
        String(entry.value).trim() !== "";
      const hasSecondary =
        entry?.secondaryValue !== undefined &&
        entry?.secondaryValue !== null &&
        String(entry.secondaryValue).trim() !== "";
      const hasRanges = Boolean(
        entry?.ranges && entry.ranges.some((r) => r.from.trim() !== "" || r.to.trim() !== "")
      );
      const hasVenueDistances = Boolean(
        entry?.venueDistances &&
          entry.venueDistances.some(
            (v) =>
              (v.venueName ?? "").trim() !== "" ||
              (v.distanceKm ?? "").trim() !== "" ||
              (v.transportMode ?? "").trim() !== "" ||
              (v.travelTimeMinutes ?? "").trim() !== "" ||
              (v.comment ?? "").trim() !== ""
          )
      );
      const hasComment = Boolean(entry?.comment && entry.comment.trim() !== "");
      if (hasPrimary || hasSecondary || hasRanges || hasVenueDistances || hasComment) {
        answeredCount += 1;
      }
    }
  }

  const distanceRaw = safe.distanceKm?.value;
  const distanceKm =
    distanceRaw !== undefined && distanceRaw !== null && String(distanceRaw).trim() !== ""
      ? parseDigitsNumber(distanceRaw)
      : null;

  const travelRaw = safe.travelTimeMinutes?.value;
  const travelTimeMinutes =
    travelRaw !== undefined && travelRaw !== null && String(travelRaw).trim() !== ""
      ? Math.round(parseDigitsNumber(travelRaw))
      : null;

  const totalRoomsAvailable = Math.round(parseDigitsNumber(safe.totalRoomsAvailable?.value));
  const singleBlockable = Math.round(parseDigitsNumber(safe.singleRoomsBlockable?.value));
  const doubleBlockable = Math.round(parseDigitsNumber(safe.doubleRoomsBlockable?.value));
  const familyBlockable = Math.round(parseDigitsNumber(safe.familyRoomsBlockable?.value));
  const suiteBlockable = Math.round(parseDigitsNumber(safe.suitesBlockable?.value));
  const totalBlockableRooms =
    singleBlockable + doubleBlockable + familyBlockable + suiteBlockable;

  const singleOnlineInr = parseDigitsNumber(safe.singleRoomPricesInr?.value);
  const singleOfferedInr = parseDigitsNumber(safe.singleRoomPricesInr?.secondaryValue);
  const singleGstPercent = String(safe.singleRoomGstPercent?.value ?? "").trim();
  const doubleOnlineInr = parseDigitsNumber(safe.doubleRoomPricesInr?.value);
  const doubleOfferedInr = parseDigitsNumber(safe.doubleRoomPricesInr?.secondaryValue);
  const doubleGstPercent = String(safe.doubleRoomGstPercent?.value ?? "").trim();
  const familyOnlineInr = parseDigitsNumber(safe.familyRoomPricesInr?.value);
  const familyOfferedInr = parseDigitsNumber(safe.familyRoomPricesInr?.secondaryValue);
  const familyGstPercent = String(safe.familyRoomGstPercent?.value ?? "").trim();
  const suiteOnlineInr = parseDigitsNumber(safe.suitePricesInr?.value);
  const suiteOfferedInr = parseDigitsNumber(safe.suitePricesInr?.secondaryValue);
  const suiteGstPercent = String(safe.suiteGstPercent?.value ?? "").trim();

  const estimatedPerNightInr = Math.round(
    singleBlockable * singleOfferedInr +
      doubleBlockable * doubleOfferedInr +
      familyBlockable * familyOfferedInr +
      suiteBlockable * suiteOfferedInr
  );

  const stayRanges = safe.availableStayDates?.ranges?.filter(
    (r) => r.from.trim() !== "" || r.to.trim() !== ""
  );
  const stayFrom = String(safe.availableStayDates?.value ?? "").trim();
  const stayTo = String(safe.availableStayDates?.secondaryValue ?? "").trim();
  const stayNote = String(safe.availableStayDates?.comment ?? "").trim();
  const rangesText =
    stayRanges && stayRanges.length > 0
      ? stayRanges
          .map((r) => (r.from && r.to ? `${r.from} to ${r.to}` : r.from || r.to))
          .join("; ")
      : stayFrom && stayTo
        ? `${stayFrom} to ${stayTo}`
        : stayFrom;
  const availableStayLabel = rangesText
    ? `${rangesText}${stayNote ? ` (${stayNote})` : ""}`
    : stayNote || "—";

  return {
    answeredCount,
    totalQuestions,
    distanceKm,
    travelTimeMinutes,
    totalRoomsAvailable,
    singleBlockable,
    doubleBlockable,
    familyBlockable,
    suiteBlockable,
    totalBlockableRooms,
    singleOnlineInr,
    singleOfferedInr,
    singleGstPercent,
    doubleOnlineInr,
    doubleOfferedInr,
    doubleGstPercent,
    familyOnlineInr,
    familyOfferedInr,
    familyGstPercent,
    suiteOnlineInr,
    suiteOfferedInr,
    suiteGstPercent,
    estimatedPerNightInr,
    roomQuality: String(safe.roomQuality?.value ?? ""),
    toiletQuality: String(safe.toiletQuality?.value ?? ""),
    housekeepingQuality: String(safe.housekeepingQuality?.value ?? ""),
    breakfastIncluded: String(safe.breakfastIncluded?.value ?? ""),
    busParking: String(safe.busParkingAvailable?.value ?? ""),
    welcomeDesk: String(safe.welcomeDeskLobby?.value ?? ""),
    complimentaryRooms: Math.round(parseDigitsNumber(safe.complimentaryRooms?.value)),
    commissionRate: String(safe.commissionRate?.value ?? ""),
    contactPersonName: String(safe.contactPersonName?.value ?? ""),
    availableStayLabel,
  };
}
