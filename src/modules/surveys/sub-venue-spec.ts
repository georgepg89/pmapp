export type SubVenueTypeCode = "INDOOR_HALL" | "EXHIBITION_HALL" | "OUTDOOR";

export const SUB_VENUE_TYPE_LABELS: Record<SubVenueTypeCode, string> = {
  INDOOR_HALL: "Indoor Hall / Auditorium",
  EXHIBITION_HALL: "Exhibition Hall",
  OUTDOOR: "Outdoor Ground / Open Area",
};

export interface VenueGeneralDetails {
  inspectionDateTime?: string;
  contactPersonName?: string;
  contactPersonComments?: string;
  teamResponsiveness?: string;
  teamResponsivenessComments?: string;
  decisionMakerStatus?: string;
  decisionMakerComments?: string;
  availableDates?: string;
  availableDatesComments?: string;
  generalVenueComments?: string;
}

export interface SubVenueAnswerEntry {
  value?: string | number | null;
  comment?: string | null;
}

export type SubVenueResponsesMap = Record<string, SubVenueAnswerEntry | undefined>;

export type SubVenueQuestionInputType =
  | "dropdown"
  | "number"
  | "inr"
  | "text"
  | "textarea";

export type SubVenueMetricKey =
  | "usableAreaSqFt"
  | "tentAreaSqFt"
  | "seatingCapacity"
  | "additionalChairs"
  | "parkingCars"
  | "mensToilets"
  | "womensToilets"
  | "greenRooms";

export interface SubVenueQuestion {
  key: string;
  label: string;
  helperText?: string;
  inputType: SubVenueQuestionInputType;
  options?: string[];
  unit?: string;
  placeholder?: string;
  allowComment?: boolean;
  costBucket?: "rental" | "addon" | "taxes";
  metricKey?: SubVenueMetricKey;
}

export interface SubVenueSection {
  id: string;
  title: string;
  description: string;
  questions: SubVenueQuestion[];
}

export const INDOOR_EXHIBITION_SECTIONS: SubVenueSection[] = [
  {
    id: "space_layout",
    title: "1. Hall Space, Layout & Access",
    description: "Dimensions, doors, visibility obstructions, layout, and elevator access.",
    questions: [
      {
        key: "usableAreaSqFt",
        label: "Total usable area of the hall (in sq. ft.)",
        helperText: "If measured in sq. m., note dimensions/sq. m. in comments (1 sq. m. ≈ 10.76 sq. ft.).",
        inputType: "number",
        unit: "sq. ft.",
        placeholder: "e.g. 45000",
        allowComment: true,
        metricKey: "usableAreaSqFt",
      },
      {
        key: "entryExitDoors",
        label: "How many entry and exit doors are available?",
        inputType: "dropdown",
        options: [
          "1–2 Doors",
          "3–4 Doors",
          "5–6 Doors",
          "7–10 Doors",
          "More than 10 Doors",
        ],
        allowComment: true,
      },
      {
        key: "pillarsObstructions",
        label: "Are there any pillars or obstructions affecting audience visibility?",
        inputType: "dropdown",
        options: [
          "No — Pillar-less Clear Span",
          "Minor Side Pillars (No Impact)",
          "Moderate Pillars (Partial Obstruction)",
          "Major Pillars Affecting Visibility",
        ],
        allowComment: true,
      },
      {
        key: "hallLayout",
        label: "What is the hall layout?",
        inputType: "dropdown",
        options: [
          "Single level (Flat floor)",
          "Multiple levels / balcony",
          "Theatre-style",
          "Other (specify in comments)",
        ],
        allowComment: true,
      },
      {
        key: "liftsElevators",
        label: "If multiple levels, are lifts or elevators available and accessible?",
        inputType: "dropdown",
        options: [
          "Not Applicable (Single Level)",
          "Yes — Passenger & Service Lifts Accessible",
          "Yes — Passenger Lift Only",
          "Limited / Needs Maintenance",
          "No Lifts Available",
        ],
        allowComment: true,
      },
    ],
  },
  {
    id: "technical_structure",
    title: "2. Internet, AC, AV, Flooring, Lighting, Power & Roof",
    description: "Built-in technical facilities, structural condition, and estimated additional ₹ costs.",
    questions: [
      {
        key: "wifiAvailable",
        label: "Is built-in Wi-Fi / internet access available?",
        inputType: "dropdown",
        options: [
          "Yes — High-speed Dedicated Bandwidth",
          "Yes — Basic / Limited Bandwidth",
          "No — External Connection Needed",
        ],
        allowComment: true,
      },
      {
        key: "costInternetInr",
        label: "Additional cost, if any, for internet access (₹)",
        inputType: "inr",
        unit: "₹",
        placeholder: "0",
        allowComment: true,
        costBucket: "addon",
      },
      {
        key: "acAvailable",
        label: "Is air-conditioning available? (Note capacity, coverage & condition in comments)",
        inputType: "dropdown",
        options: [
          "Yes — Central AC (Good Condition & Full Coverage)",
          "Yes — AC Available (Partial / Needs Check)",
          "No Air-Conditioning (External Cooling Needed)",
        ],
        allowComment: true,
      },
      {
        key: "costAcInr",
        label: "Additional cost for air-conditioning (₹)",
        inputType: "inr",
        unit: "₹",
        placeholder: "0",
        allowComment: true,
        costBucket: "addon",
      },
      {
        key: "audioPaAvailable",
        label: "Is an audio / public-address (PA) system available?",
        inputType: "dropdown",
        options: [
          "Yes — Event-Grade PA System (Good Condition)",
          "Yes — Basic PA Only (Additional Sound Required)",
          "No — Full External Sound Required",
        ],
        allowComment: true,
      },
      {
        key: "videoProjectionAvailable",
        label: "Is a video / projection / LED screen system available?",
        inputType: "dropdown",
        options: [
          "Yes — LED Screens / Projectors Available",
          "Yes — Basic Screens Only (Upgrade Needed)",
          "No — External LED / Projection Required",
        ],
        allowComment: true,
      },
      {
        key: "costAvInr",
        label: "Estimated cost of additional audio-visual equipment or setup required (₹)",
        inputType: "inr",
        unit: "₹",
        placeholder: "0",
        allowComment: true,
        costBucket: "addon",
      },
      {
        key: "floorTypeCondition",
        label: "Floor type and present condition",
        inputType: "dropdown",
        options: [
          "Tiles / Marble / Granite — Good Condition",
          "Concrete — Good Condition",
          "Carpeted / Matting — Good Condition",
          "Worn / Uneven — Matting or Preparation Required",
          "Other (specify in comments)",
        ],
        allowComment: true,
      },
      {
        key: "costFlooringInr",
        label: "Estimated additional cost for flooring / floor preparation / carpeting (₹)",
        inputType: "inr",
        unit: "₹",
        placeholder: "0",
        allowComment: true,
        costBucket: "addon",
      },
      {
        key: "hallLighting",
        label: "Is hall lighting adequate for the event?",
        inputType: "dropdown",
        options: [
          "Yes — Adequate & Good Condition",
          "Partially Adequate — Extra Lights Needed",
          "Inadequate — Full Event Lighting Required",
        ],
        allowComment: true,
      },
      {
        key: "costLightingInr",
        label: "Additional cost for hall / stage lighting (₹)",
        inputType: "inr",
        unit: "₹",
        placeholder: "0",
        allowComment: true,
        costBucket: "addon",
      },
      {
        key: "acousticsSoundproofing",
        label: "Is acoustic treatment or soundproofing / sound panelling available?",
        inputType: "dropdown",
        options: [
          "Yes — Full Acoustic Treatment",
          "Partial Sound Panelling",
          "No — High Echo / Needs Sound Management",
        ],
        allowComment: true,
      },
      {
        key: "powerBackup",
        label: "Is a reliable power backup (DG) system available? (Note kVA capacity in comments)",
        inputType: "dropdown",
        options: [
          "Yes — 100% Backup (Covers AC, Lights & AV)",
          "Yes — Partial Backup Only (Extra DG Needed)",
          "No Backup — External Generators Required",
        ],
        allowComment: true,
      },
      {
        key: "costPowerBackupInr",
        label: "Additional cost for power backup / generator / fuel, if required (₹)",
        inputType: "inr",
        unit: "₹",
        placeholder: "0",
        allowComment: true,
        costBucket: "addon",
      },
      {
        key: "roofType",
        label: "What is the roof type?",
        inputType: "dropdown",
        options: [
          "Concrete",
          "Sheet / Metal (Insulated)",
          "Sheet / Metal (Uninsulated)",
          "Other (specify in comments)",
        ],
        allowComment: true,
      },
      {
        key: "roofWallsCondition",
        label: "Overall condition of the roof and walls",
        inputType: "dropdown",
        options: ["Excellent", "Good", "Fair", "Poor"],
        allowComment: true,
      },
      {
        key: "costRoofWallRepairsInr",
        label: "Estimated cost of any roof or wall repairs, cleaning or upgrades (₹)",
        inputType: "inr",
        unit: "₹",
        placeholder: "0",
        allowComment: true,
        costBucket: "addon",
      },
    ],
  },
  {
    id: "seating_stage",
    title: "3. Seating Capacity, Chairs & Stage",
    description: "Fixed/movable seats, total LBD seating capacity, chair hire, and stage setup.",
    questions: [
      {
        key: "fixedSeatsAvailable",
        label: "Are fixed seats available? (Note type & total number in comments)",
        inputType: "dropdown",
        options: [
          "No Fixed Seats (Flat Floor)",
          "Yes — Push-Back Seats",
          "Yes — Bucket Seats",
          "Yes — Standard Fixed Seats",
        ],
        allowComment: true,
      },
      {
        key: "movableChairsAvailable",
        label: "Are movable / loose chairs available at venue? (Note quantity & armrests in comments)",
        inputType: "dropdown",
        options: [
          "Yes — With Armrests",
          "Yes — Without Armrests",
          "Mixed Chairs Available",
          "No Movable Chairs Available",
        ],
        allowComment: true,
      },
      {
        key: "seatingCapacity",
        label: "Total seating capacity achievable (LBD standard)",
        inputType: "number",
        unit: "pax",
        placeholder: "e.g. 3500",
        allowComment: true,
        metricKey: "seatingCapacity",
      },
      {
        key: "additionalChairsToHire",
        label: "How many additional chairs would need to be hired?",
        inputType: "number",
        unit: "chairs",
        placeholder: "e.g. 1500",
        allowComment: true,
        metricKey: "additionalChairs",
      },
      {
        key: "costChairHireInr",
        label: "Estimated cost of hiring additional chairs (₹)",
        inputType: "inr",
        unit: "₹",
        placeholder: "0",
        allowComment: true,
        costBucket: "addon",
      },
      {
        key: "stageSizeMetres",
        label: "Stage size (length × breadth, in metres)",
        inputType: "text",
        placeholder: "e.g. 18m × 10m (or Temporary Stage Needed)",
        allowComment: true,
      },
      {
        key: "stageFacingLights",
        label: "Are stage-facing / focusing lights available?",
        inputType: "dropdown",
        options: [
          "Yes — Adequate & Good Condition",
          "Yes — Needs Additional Stage Lights",
          "No — Stage Lights Needed",
        ],
        allowComment: true,
      },
    ],
  },
  {
    id: "washrooms_rooms",
    title: "4. Toilets, Water Supply, Green Rooms & Ancillary Rooms",
    description: "Washroom counts, cleanliness, portable toilets, water, green rooms, office, and storage.",
    questions: [
      {
        key: "mensToiletsCount",
        label: "Number of men's urinals and toilets available",
        inputType: "number",
        unit: "units",
        placeholder: "e.g. 24",
        allowComment: true,
        metricKey: "mensToilets",
      },
      {
        key: "womensToiletsCount",
        label: "Number of women's toilets available",
        inputType: "number",
        unit: "units",
        placeholder: "e.g. 20",
        allowComment: true,
        metricKey: "womensToilets",
      },
      {
        key: "toiletCondition",
        label: "Overall condition, cleanliness and accessibility of toilet facilities",
        inputType: "dropdown",
        options: ["Excellent", "Good", "Fair", "Poor"],
        allowComment: true,
      },
      {
        key: "portableToiletsSpace",
        label: "Where could additional portable / bio toilets be installed, if required?",
        inputType: "dropdown",
        options: [
          "Not Required (Existing Toilets Sufficient)",
          "Good Outdoor Space Adjacent to Hall",
          "Limited Space Available (Specify in comments)",
        ],
        allowComment: true,
      },
      {
        key: "costPortableToiletsInr",
        label: "Additional cost for portable / bio toilets, if required (₹)",
        inputType: "inr",
        unit: "₹",
        placeholder: "0",
        allowComment: true,
        costBucket: "addon",
      },
      {
        key: "waterSupplyAvailable",
        label: "Is a reliable water supply available at the venue?",
        inputType: "dropdown",
        options: [
          "Yes — Continuous Reliable Supply",
          "Partial — Water Tanker Backup Needed",
          "No — Tanker Arrangement Required",
        ],
        allowComment: true,
      },
      {
        key: "costWaterSupplyInr",
        label: "Additional cost for water supply, if required (₹)",
        inputType: "inr",
        unit: "₹",
        placeholder: "0",
        allowComment: true,
        costBucket: "addon",
      },
      {
        key: "greenRoomsCount",
        label: "How many green rooms are available?",
        inputType: "number",
        unit: "rooms",
        placeholder: "e.g. 2",
        allowComment: true,
        metricKey: "greenRooms",
      },
      {
        key: "additionalRoomsAvailable",
        label: "Are additional rooms available? (Note purpose, count & rental rate in comments)",
        inputType: "dropdown",
        options: [
          "Yes — Included in Hall Rental",
          "Yes — Available at Extra Charge",
          "No Additional Rooms",
        ],
        allowComment: true,
      },
      {
        key: "officeConferenceRooms",
        label: "Are office or conference rooms available?",
        inputType: "dropdown",
        options: [
          "Yes — Included",
          "Yes — Chargeable (Note charges in comments)",
          "Not Available",
        ],
        allowComment: true,
      },
      {
        key: "storageRooms",
        label: "Are storage rooms available?",
        inputType: "dropdown",
        options: [
          "Yes — Included",
          "Yes — Chargeable (Note charges in comments)",
          "Not Available",
        ],
        allowComment: true,
      },
    ],
  },
  {
    id: "parking_safety_cleaning",
    title: "5. Drop-Off, Parking, Surroundings, Safety & Housekeeping",
    description: "Vehicle access, parking capacity, safety controls, and cleaning costs.",
    questions: [
      {
        key: "vehicleDropOff",
        label: "Can vehicles safely drop off and pick up attendees at or near the venue?",
        inputType: "dropdown",
        options: [
          "Yes — Dedicated Spacious Drop-off Porch",
          "Yes — Managed Internal Road Drop-off",
          "Limited / Congested Access",
        ],
        allowComment: true,
      },
      {
        key: "parkingDistance",
        label: "How far is the parking area from the hall?",
        inputType: "dropdown",
        options: [
          "On-Site / Within Campus (< 100 m)",
          "Short Walk (100 m – 400 m)",
          "Remote Parking — Shuttle Needed (> 400 m)",
        ],
        allowComment: true,
      },
      {
        key: "parkingCapacityCars",
        label: "Car parking capacity (note 2-wheelers & buses in comments)",
        inputType: "number",
        unit: "cars",
        placeholder: "e.g. 800",
        allowComment: true,
        metricKey: "parkingCars",
      },
      {
        key: "additionalParkingLocation",
        label: "If additional parking is required, is overflow parking available nearby?",
        inputType: "dropdown",
        options: [
          "Not Required — On-Site Sufficient",
          "Yes — Overflow Ground Available Nearby",
          "Needs External Arrangement",
        ],
        allowComment: true,
      },
      {
        key: "costParkingInr",
        label: "Estimated parking charges (₹)",
        inputType: "inr",
        unit: "₹",
        placeholder: "0",
        allowComment: true,
        costBucket: "addon",
      },
      {
        key: "immediateSurroundings",
        label: "Immediate surroundings of the hall",
        inputType: "dropdown",
        options: [
          "Clean, Quiet & Well-Maintained",
          "Commercial / Moderate Traffic",
          "High Traffic / Congested",
          "Industrial / Under Construction Nearby",
        ],
        allowComment: true,
      },
      {
        key: "noiseDustOdour",
        label: "Any concerns relating to noise, dust, smoke or unpleasant odours?",
        inputType: "dropdown",
        options: [
          "No Concerns",
          "Minor External Noise / Traffic",
          "Yes — Dust / Smoke / Odour Concern (Explain in comments)",
        ],
        allowComment: true,
      },
      {
        key: "emergencyAssembly",
        label: "Is there a designated emergency assembly point & evacuation plan?",
        inputType: "dropdown",
        options: [
          "Yes — Clearly Marked Assembly Point",
          "Open Space Available (Needs Signage)",
          "No — Evacuation Plan Required",
        ],
        allowComment: true,
      },
      {
        key: "fireFirstAidSafety",
        label: "Fire, first-aid and safety equipment condition & accessibility",
        inputType: "dropdown",
        options: [
          "Complete Hydrants, Extinguishers & First-Aid (Good)",
          "Basic Extinguishers Only (Supplement Needed)",
          "Inadequate — Full Safety Setup Required",
        ],
        allowComment: true,
      },
      {
        key: "costSafetyEquipmentInr",
        label: "Additional cost for safety / fire / first-aid equipment, if required (₹)",
        inputType: "inr",
        unit: "₹",
        placeholder: "0",
        allowComment: true,
        costBucket: "addon",
      },
      {
        key: "physicalHazards",
        label: "Any physical or environmental hazards in hall, walkways or access routes?",
        inputType: "dropdown",
        options: [
          "None Identified",
          "Minor Hazards (Easily Controlled)",
          "Yes — Hazards Require Controls (Describe in comments)",
        ],
        allowComment: true,
      },
      {
        key: "cleaningHousekeeping",
        label: "How will cleaning and housekeeping be managed (before, during & after)?",
        inputType: "dropdown",
        options: [
          "Managed by Venue Staff (Included)",
          "Managed by Venue Staff (Extra Charge)",
          "External Housekeeping Team Required",
        ],
        allowComment: true,
      },
      {
        key: "costCleaningWasteInr",
        label: "Estimated cost of cleaning and waste management (₹)",
        inputType: "inr",
        unit: "₹",
        placeholder: "0",
        allowComment: true,
        costBucket: "addon",
      },
    ],
  },
  {
    id: "rental_summary",
    title: "6. Venue Rental, Cost Summary & Final Evaluation (₹)",
    description: "Quoted 3-day rental, inclusions/exclusions, taxes/deposits, setup days, and pros/cons.",
    questions: [
      {
        key: "quotedRentalInr",
        label: "Quoted net venue rental for the full 3-day event period (₹)",
        inputType: "inr",
        unit: "₹",
        placeholder: "e.g. 1500000",
        allowComment: true,
        costBucket: "rental",
      },
      {
        key: "includedInRental",
        label: "Items, facilities and services INCLUDED in quoted rental",
        inputType: "dropdown",
        options: [
          "Hall + Central AC + Basic Lights + Power",
          "Hall + Basic Lights Only (AC/DG Extra)",
          "Bare Hall Space Only",
          "All-Inclusive Package (Specify in comments)",
        ],
        allowComment: true,
      },
      {
        key: "excludedFromRental",
        label: "Items, facilities and services EXCLUDED from quoted rental",
        inputType: "text",
        placeholder: "e.g. GST, DG fuel, AV, extra chairs, housekeeping...",
        allowComment: true,
      },
      {
        key: "taxesDepositsChargesInr",
        label: "Applicable taxes (GST), service charges, security deposits or other fees (₹)",
        helperText: "Enter non-refundable tax/service fee amount in ₹; note refundable deposit details in comments.",
        inputType: "inr",
        unit: "₹",
        placeholder: "0",
        allowComment: true,
        costBucket: "taxes",
      },
      {
        key: "setupDaysBefore",
        label: "How many days before can the organizing team access the hall for setup?",
        inputType: "dropdown",
        options: [
          "Same Day Only",
          "1 Day Before (Included)",
          "1 Day Before (Paid)",
          "2 Days Before",
          "3+ Days Before",
        ],
        allowComment: true,
      },
      {
        key: "vacateDaysAfter",
        label: "How many days after must the hall be vacated and handed back?",
        inputType: "dropdown",
        options: [
          "Same Night After Event",
          "Next Morning / 1 Day After",
          "2 Days After",
        ],
        allowComment: true,
      },
      {
        key: "photographsTaken",
        label: "Have sufficient photographs of the venue, facilities & surroundings been taken?",
        inputType: "dropdown",
        options: [
          "Yes — Complete Photos Taken",
          "Partial — More Photos Needed",
          "No — Pending",
        ],
        allowComment: true,
      },
      {
        key: "keyAdvantages",
        label: "Key advantages or positive features of this sub-venue",
        inputType: "textarea",
        placeholder: "List strengths (e.g. pillar-less hall, strong central AC, ample parking)...",
        allowComment: false,
      },
      {
        key: "keyDisadvantages",
        label: "Key disadvantages, concerns or limitations of this sub-venue",
        inputType: "textarea",
        placeholder: "List limitations or risks...",
        allowComment: false,
      },
    ],
  },
];

export const OUTDOOR_SECTIONS: SubVenueSection[] = [
  {
    id: "ground_tent",
    title: "1. Ground Area, Surface & German Tent / Structure",
    description: "Usable ground dimensions, surface condition, levelling, and German tent coverage.",
    questions: [
      {
        key: "usableAreaSqFt",
        label: "Total usable ground area in sq. ft. (note length × breadth in comments)",
        inputType: "number",
        unit: "sq. ft.",
        placeholder: "e.g. 120000",
        allowComment: true,
        metricKey: "usableAreaSqFt",
      },
      {
        key: "groundSurfaceType",
        label: "Ground surface type, evenness and suitability",
        inputType: "dropdown",
        options: [
          "Level sand / soil — Even & Suitable",
          "Paving tiles — Even & Suitable",
          "Concrete — Even & Suitable",
          "Turf / Grass — Even",
          "Uneven Surface — Levelling / Preparation Required",
          "Other (specify in comments)",
        ],
        allowComment: true,
      },
      {
        key: "costGroundPrepInr",
        label: "Estimated additional cost for ground preparation or flooring (₹)",
        inputType: "inr",
        unit: "₹",
        placeholder: "0",
        allowComment: true,
        costBucket: "addon",
      },
      {
        key: "germanTentAreaSqFt",
        label: "Proposed German tent / covered hanger area in sq. ft. (note L × B in comments)",
        inputType: "number",
        unit: "sq. ft.",
        placeholder: "e.g. 80000",
        allowComment: true,
        metricKey: "tentAreaSqFt",
      },
      {
        key: "costGermanTentInr",
        label: "Estimated cost for German tent / hanger structure, if applicable (₹)",
        inputType: "inr",
        unit: "₹",
        placeholder: "0",
        allowComment: true,
        costBucket: "addon",
      },
    ],
  },
  {
    id: "outdoor_toilets_water",
    title: "2. Toilets, Portable Bio-Toilets & Water Supply",
    description: "Permanent toilets on ground, portable bio-toilet placement, and water supply.",
    questions: [
      {
        key: "mensToiletsCount",
        label: "Permanent men's urinals and toilets available on site",
        inputType: "number",
        unit: "units",
        placeholder: "e.g. 10",
        allowComment: true,
        metricKey: "mensToilets",
      },
      {
        key: "womensToiletsCount",
        label: "Permanent women's toilets available on site",
        inputType: "number",
        unit: "units",
        placeholder: "e.g. 10",
        allowComment: true,
        metricKey: "womensToilets",
      },
      {
        key: "toiletCondition",
        label: "Overall condition, cleanliness and accessibility of existing toilets",
        inputType: "dropdown",
        options: ["Excellent", "Good", "Fair", "Poor", "No Permanent Toilets On-Site"],
        allowComment: true,
      },
      {
        key: "portableToiletsPlan",
        label: "Additional portable / bio toilets required & installation location",
        inputType: "dropdown",
        options: [
          "Yes — Full Bio-Toilet Bank Required (Note count & spot in comments)",
          "Yes — Supplemental Bio-Toilets Required",
          "Not Required",
        ],
        allowComment: true,
      },
      {
        key: "costPortableToiletsInr",
        label: "Estimated additional cost for portable / bio toilets (₹)",
        inputType: "inr",
        unit: "₹",
        placeholder: "0",
        allowComment: true,
        costBucket: "addon",
      },
      {
        key: "waterSupplyAvailable",
        label: "Is a reliable water supply available on the ground?",
        inputType: "dropdown",
        options: [
          "Yes — Reliable On-Site Water Connection",
          "Limited — Water Tankers Required",
          "No — Full Tanker Arrangement Needed",
        ],
        allowComment: true,
      },
      {
        key: "costWaterSupplyInr",
        label: "Estimated cost for water supply / tankers (₹)",
        inputType: "inr",
        unit: "₹",
        placeholder: "0",
        allowComment: true,
        costBucket: "addon",
      },
    ],
  },
  {
    id: "outdoor_technical",
    title: "3. Tent AC, Internet, Audio, Video, Acoustics, Lighting & Power",
    description: "Proposed technical arrangements and estimated ₹ costs for the outdoor setup.",
    questions: [
      {
        key: "tentAcArrangement",
        label: "Air-conditioning arrangement proposed for the tent / covered area",
        inputType: "dropdown",
        options: [
          "Package / Ductable AC Units Proposed",
          "Air Coolers / Industrial Fans Proposed",
          "Open Ventilation (No AC)",
        ],
        allowComment: true,
      },
      {
        key: "costAcInr",
        label: "Estimated cost for air-conditioning / cooling (₹)",
        inputType: "inr",
        unit: "₹",
        placeholder: "0",
        allowComment: true,
        costBucket: "addon",
      },
      {
        key: "internetArrangement",
        label: "Internet / Wi-Fi arrangement available or proposed",
        inputType: "dropdown",
        options: [
          "Temporary Fiber Leased Line Proposed",
          "Venue Fiber / Wi-Fi Available",
          "Multi-SIM 5G Bonding Router Proposed",
        ],
        allowComment: true,
      },
      {
        key: "costInternetInr",
        label: "Estimated cost for internet access (₹)",
        inputType: "inr",
        unit: "₹",
        placeholder: "0",
        allowComment: true,
        costBucket: "addon",
      },
      {
        key: "audioArrangement",
        label: "Audio / public-address (PA) system available or proposed",
        inputType: "dropdown",
        options: [
          "Outdoor Line-Array PA + Delay Towers Proposed",
          "Standard PA System Proposed",
          "Venue Audio Available",
        ],
        allowComment: true,
      },
      {
        key: "costAudioInr",
        label: "Estimated cost for the audio system (₹)",
        inputType: "inr",
        unit: "₹",
        placeholder: "0",
        allowComment: true,
        costBucket: "addon",
      },
      {
        key: "videoArrangement",
        label: "Video / projection / LED wall system available or proposed",
        inputType: "dropdown",
        options: [
          "Daylight-Bright Outdoor LED Walls Proposed",
          "Projection Screens inside Tent",
          "Not Required",
        ],
        allowComment: true,
      },
      {
        key: "costVideoInr",
        label: "Estimated cost for the video / projection / LED system (₹)",
        inputType: "inr",
        unit: "₹",
        placeholder: "0",
        allowComment: true,
        costBucket: "addon",
      },
      {
        key: "acousticTreatment",
        label: "Acoustic treatment or sound panelling required",
        inputType: "dropdown",
        options: [
          "Tent Fabric Lining / Acoustic Draping Proposed",
          "Directional Delay Speakers Only (No Panelling)",
          "Noise Barrier Required Near Boundary",
        ],
        allowComment: true,
      },
      {
        key: "costAcousticsInr",
        label: "Estimated cost for acoustic treatment or sound panelling (₹)",
        inputType: "inr",
        unit: "₹",
        placeholder: "0",
        allowComment: true,
        costBucket: "addon",
      },
      {
        key: "lightingArrangement",
        label: "Lighting arrangement for ground, tent, pathways and stage",
        inputType: "dropdown",
        options: [
          "Full Tent, Stage & Perimeter Tower Lighting Proposed",
          "Venue Floodlights + Extra Tent/Stage Lighting",
        ],
        allowComment: true,
      },
      {
        key: "costLightingInr",
        label: "Estimated cost for lighting (₹)",
        inputType: "inr",
        unit: "₹",
        placeholder: "0",
        allowComment: true,
        costBucket: "addon",
      },
      {
        key: "powerBackup",
        label: "Reliable power & synchronized silent DG backup arrangement",
        inputType: "dropdown",
        options: [
          "Synchronized Silent DG Fleet (100% Event Load)",
          "Grid Power + DG Backup Available On-Site",
          "Hybrid Grid + Hired Silent DGs",
        ],
        allowComment: true,
      },
      {
        key: "costPowerBackupInr",
        label: "Estimated cost for power / DG sets & fuel (₹)",
        inputType: "inr",
        unit: "₹",
        placeholder: "0",
        allowComment: true,
        costBucket: "addon",
      },
    ],
  },
  {
    id: "outdoor_seating_stage",
    title: "4. Seating Capacity, Chair Hire & Stage Construction",
    description: "Planned seating capacity, chair hire with/without armrests, and stage fabrication.",
    questions: [
      {
        key: "seatingCapacity",
        label: "Total seating capacity planned for this outdoor venue",
        inputType: "number",
        unit: "pax",
        placeholder: "e.g. 10000",
        allowComment: true,
        metricKey: "seatingCapacity",
      },
      {
        key: "additionalChairsToHire",
        label: "How many chairs need to be hired? (Note armrest requirement in comments)",
        inputType: "number",
        unit: "chairs",
        placeholder: "e.g. 10000",
        allowComment: true,
        metricKey: "additionalChairs",
      },
      {
        key: "costChairHireInr",
        label: "Estimated cost for chair hire (₹)",
        inputType: "inr",
        unit: "₹",
        placeholder: "0",
        allowComment: true,
        costBucket: "addon",
      },
      {
        key: "stageSizeSqFt",
        label: "Proposed stage size (length × breadth, in sq. ft.)",
        inputType: "text",
        placeholder: "e.g. 60 ft × 40 ft (2,400 sq. ft.)",
        allowComment: true,
      },
      {
        key: "stageConstruction",
        label: "Stage construction, covering or finishing required",
        inputType: "dropdown",
        options: [
          "Fabricated Steel/Wood Stage + Truss Roof + Carpeting",
          "Stage Inside Main German Tent (No Separate Roof)",
          "Existing Permanent Outdoor Stage + Finishing",
        ],
        allowComment: true,
      },
      {
        key: "costStageSetupInr",
        label: "Estimated cost for stage construction and setup (₹)",
        inputType: "inr",
        unit: "₹",
        placeholder: "0",
        allowComment: true,
        costBucket: "addon",
      },
    ],
  },
  {
    id: "outdoor_parking_safety",
    title: "5. Parking, Temporary Rooms, Safety & Housekeeping",
    description: "Drop-off, parking capacity, portable office/storage cabins, safety, and waste management.",
    questions: [
      {
        key: "vehicleDropOff",
        label: "Can vehicles safely drop off and pick up attendees at or near the ground?",
        inputType: "dropdown",
        options: [
          "Yes — Wide On-Site Drop-off Bay",
          "Yes — Managed Access Road Drop-off",
          "Narrow Approach — Traffic Marshals Required",
        ],
        allowComment: true,
      },
      {
        key: "parkingDistance",
        label: "How far is the parking area from the ground?",
        inputType: "dropdown",
        options: [
          "On-Site / Adjacent (< 100 m)",
          "Walking Distance (100 m – 500 m)",
          "Remote Ground — Shuttle Required (> 500 m)",
        ],
        allowComment: true,
      },
      {
        key: "parkingCapacityCars",
        label: "Car parking capacity (note 2-wheelers & buses in comments)",
        inputType: "number",
        unit: "cars",
        placeholder: "e.g. 1500",
        allowComment: true,
        metricKey: "parkingCars",
      },
      {
        key: "additionalParkingLocation",
        label: "If additional parking is required, is overflow parking available nearby?",
        inputType: "dropdown",
        options: [
          "Not Required — On-Site Sufficient",
          "Yes — Nearby Ground Available",
          "Needs Police / External Ground Coordination",
        ],
        allowComment: true,
      },
      {
        key: "costParkingInr",
        label: "Estimated parking charges / ground preparation (₹)",
        inputType: "inr",
        unit: "₹",
        placeholder: "0",
        allowComment: true,
        costBucket: "addon",
      },
      {
        key: "officeConferenceRooms",
        label: "Are office / green / conference rooms available (or portable cabins needed)?",
        inputType: "dropdown",
        options: [
          "Permanent Rooms Available On-Site",
          "Portable AC Cabins / Pagodas Required",
          "Not Available",
        ],
        allowComment: true,
      },
      {
        key: "storageRooms",
        label: "Are storage rooms available (or storage tent/container needed)?",
        inputType: "dropdown",
        options: [
          "Permanent Storage Available",
          "Temporary Storage Pagoda / Container Needed",
          "Not Available",
        ],
        allowComment: true,
      },
      {
        key: "noiseDustOdour",
        label: "Any concerns relating to noise restrictions, dust, smoke or odours?",
        inputType: "dropdown",
        options: [
          "No Concerns",
          "Sound Time Limit / Residential Proximity",
          "Dust / Waterlogging / Odour Concern (Explain in comments)",
        ],
        allowComment: true,
      },
      {
        key: "emergencyAssembly",
        label: "Designated emergency assembly point & evacuation routes",
        inputType: "dropdown",
        options: [
          "Ample Open Perimeter & Wide Exits",
          "Proposed Evacuation Plan Required",
        ],
        allowComment: true,
      },
      {
        key: "fireFirstAidSafety",
        label: "Fire, first-aid, ambulance and safety equipment availability",
        inputType: "dropdown",
        options: [
          "Standby Fire Tender + Extinguishers + First-Aid Tent Planned",
          "On-Site Equipment Available (Needs Supplement)",
        ],
        allowComment: true,
      },
      {
        key: "costSafetyEquipmentInr",
        label: "Estimated cost for safety / fire / medical equipment (₹)",
        inputType: "inr",
        unit: "₹",
        placeholder: "0",
        allowComment: true,
        costBucket: "addon",
      },
      {
        key: "physicalHazards",
        label: "Any physical or environmental hazards (drainage, overhead lines, access)?",
        inputType: "dropdown",
        options: [
          "None Identified",
          "Minor Hazards (Controllable)",
          "Yes — Weather / Drainage / Overhead Lines (Explain in comments)",
        ],
        allowComment: true,
      },
      {
        key: "cleaningHousekeeping",
        label: "Cleaning, housekeeping and waste management (before, during & after)",
        inputType: "dropdown",
        options: [
          "External Housekeeping & Waste Agency Planned",
          "Managed by Ground Owner (Included)",
          "Managed by Ground Owner (Extra Cost)",
        ],
        allowComment: true,
      },
      {
        key: "costCleaningWasteInr",
        label: "Estimated cost for cleaning and waste management (₹)",
        inputType: "inr",
        unit: "₹",
        placeholder: "0",
        allowComment: true,
        costBucket: "addon",
      },
    ],
  },
  {
    id: "outdoor_rental_summary",
    title: "6. Ground Rental, Cost Summary & Final Evaluation (₹)",
    description: "Quoted 3-day ground rental, inclusions/exclusions, taxes/deposits, photos, and pros/cons.",
    questions: [
      {
        key: "quotedRentalInr",
        label: "Quoted net venue / ground rental for the full 3-day event period (₹)",
        inputType: "inr",
        unit: "₹",
        placeholder: "e.g. 800000",
        allowComment: true,
        costBucket: "rental",
      },
      {
        key: "includedInRental",
        label: "Items, facilities and services INCLUDED in quoted rental",
        inputType: "dropdown",
        options: [
          "Open Ground Space Only",
          "Ground + Parking Area",
          "Ground + Basic Water & Power Point",
          "Other (specify in comments)",
        ],
        allowComment: true,
      },
      {
        key: "excludedFromRental",
        label: "Items, facilities and services EXCLUDED from quoted rental",
        inputType: "text",
        placeholder: "e.g. Tent, AC, DG, toilets, chairs, stage, GST, deposits...",
        allowComment: true,
      },
      {
        key: "taxesDepositsChargesInr",
        label: "Applicable taxes (GST), municipal fees, security charges or non-refundable fees (₹)",
        helperText: "Enter non-refundable taxes/fees in ₹; note refundable security deposit in comments.",
        inputType: "inr",
        unit: "₹",
        placeholder: "0",
        allowComment: true,
        costBucket: "taxes",
      },
      {
        key: "photographsTaken",
        label: "Have sufficient photographs of the ground, access roads & surroundings been taken?",
        inputType: "dropdown",
        options: [
          "Yes — Complete Photos Taken",
          "Partial — More Photos Needed",
          "No — Pending",
        ],
        allowComment: true,
      },
      {
        key: "keyAdvantages",
        label: "Key advantages or positive features of this outdoor sub-venue",
        inputType: "textarea",
        placeholder: "List strengths (e.g. fits all 10,000 pax in single span, highway access)...",
        allowComment: false,
      },
      {
        key: "keyDisadvantages",
        label: "Key disadvantages, concerns or limitations of this outdoor sub-venue",
        inputType: "textarea",
        placeholder: "List limitations or risks (e.g. rain drainage, full tent + AC cost)...",
        allowComment: false,
      },
    ],
  },
];

export function getSectionsForSubVenueType(type: SubVenueTypeCode): SubVenueSection[] {
  return type === "OUTDOOR" ? OUTDOOR_SECTIONS : INDOOR_EXHIBITION_SECTIONS;
}

function toCleanNumber(val: string | number | null | undefined): number {
  if (val === null || val === undefined || val === "") return 0;
  const num = typeof val === "number" ? val : Number(String(val).replace(/,/g, "").trim());
  return Number.isFinite(num) && num >= 0 ? num : 0;
}

export interface SubVenueComputedTotals {
  usableAreaSqFt: number;
  tentAreaSqFt: number;
  seatingCapacity: number;
  additionalChairs: number;
  parkingCars: number;
  mensToilets: number;
  womensToilets: number;
  greenRooms: number;
  quotedRentalInr: number;
  taxesAndFeesInr: number;
  addonCostsInr: number;
  additionalCostInr: number;
  totalEstimatedCostInr: number;
  answeredCount: number;
  totalQuestions: number;
  costBreakdown: Array<{ key: string; label: string; amountInr: number }>;
}

export function computeSubVenueTotals(
  type: SubVenueTypeCode,
  responses: SubVenueResponsesMap | null | undefined
): SubVenueComputedTotals {
  const sections = getSectionsForSubVenueType(type);
  const safeResponses = responses ?? {};

  let usableAreaSqFt = 0;
  let tentAreaSqFt = 0;
  let seatingCapacity = 0;
  let additionalChairs = 0;
  let parkingCars = 0;
  let mensToilets = 0;
  let womensToilets = 0;
  let greenRooms = 0;

  let quotedRentalInr = 0;
  let taxesAndFeesInr = 0;
  let addonCostsInr = 0;
  let answeredCount = 0;
  let totalQuestions = 0;
  const costBreakdown: Array<{ key: string; label: string; amountInr: number }> = [];

  for (const section of sections) {
    for (const q of section.questions) {
      totalQuestions += 1;
      const entry = safeResponses[q.key];
      const rawVal = entry?.value;
      const hasVal = rawVal !== undefined && rawVal !== null && String(rawVal).trim() !== "";
      const hasComment = Boolean(entry?.comment && entry.comment.trim() !== "");
      if (hasVal || hasComment) {
        answeredCount += 1;
      }

      if (q.metricKey) {
        const n = toCleanNumber(rawVal);
        if (q.metricKey === "usableAreaSqFt") usableAreaSqFt += n;
        else if (q.metricKey === "tentAreaSqFt") tentAreaSqFt += n;
        else if (q.metricKey === "seatingCapacity") seatingCapacity += Math.round(n);
        else if (q.metricKey === "additionalChairs") additionalChairs += Math.round(n);
        else if (q.metricKey === "parkingCars") parkingCars += Math.round(n);
        else if (q.metricKey === "mensToilets") mensToilets += Math.round(n);
        else if (q.metricKey === "womensToilets") womensToilets += Math.round(n);
        else if (q.metricKey === "greenRooms") greenRooms += Math.round(n);
      }

      if (q.costBucket) {
        const amt = Math.round(toCleanNumber(rawVal) * 100) / 100;
        if (q.costBucket === "rental") {
          quotedRentalInr += amt;
        } else if (q.costBucket === "taxes") {
          taxesAndFeesInr += amt;
        } else if (q.costBucket === "addon") {
          addonCostsInr += amt;
        }
        if (amt > 0) {
          costBreakdown.push({ key: q.key, label: q.label, amountInr: amt });
        }
      }
    }
  }

  const additionalCostInr = Math.round((addonCostsInr + taxesAndFeesInr) * 100) / 100;
  const totalEstimatedCostInr = Math.round((quotedRentalInr + additionalCostInr) * 100) / 100;

  return {
    usableAreaSqFt,
    tentAreaSqFt,
    seatingCapacity,
    additionalChairs,
    parkingCars,
    mensToilets,
    womensToilets,
    greenRooms,
    quotedRentalInr,
    taxesAndFeesInr,
    addonCostsInr,
    additionalCostInr,
    totalEstimatedCostInr,
    answeredCount,
    totalQuestions,
    costBreakdown,
  };
}

export interface SubVenueSummaryInput {
  id: string;
  name: string;
  subVenueType: SubVenueTypeCode;
  isSelectedForEvent: boolean;
  responses: SubVenueResponsesMap;
}

export function computeCombinedSubVenuesSummary(items: SubVenueSummaryInput[]) {
  const selected = items.filter((i) => i.isSelectedForEvent);
  let totalSeatingCapacity = 0;
  let totalUsableAreaSqFt = 0;
  let totalTentAreaSqFt = 0;
  let totalParkingCars = 0;
  let totalAdditionalChairs = 0;
  let totalMensToilets = 0;
  let totalWomensToilets = 0;
  let totalGreenRooms = 0;
  let totalQuotedRentalInr = 0;
  let totalTaxesAndFeesInr = 0;
  let totalAddonCostsInr = 0;
  let grandTotalInr = 0;

  const perSubVenue = items.map((sv) => {
    const totals = computeSubVenueTotals(sv.subVenueType, sv.responses);
    if (sv.isSelectedForEvent) {
      totalSeatingCapacity += totals.seatingCapacity;
      totalUsableAreaSqFt += totals.usableAreaSqFt;
      totalTentAreaSqFt += totals.tentAreaSqFt;
      totalParkingCars += totals.parkingCars;
      totalAdditionalChairs += totals.additionalChairs;
      totalMensToilets += totals.mensToilets;
      totalWomensToilets += totals.womensToilets;
      totalGreenRooms += totals.greenRooms;
      totalQuotedRentalInr += totals.quotedRentalInr;
      totalTaxesAndFeesInr += totals.taxesAndFeesInr;
      totalAddonCostsInr += totals.addonCostsInr;
      grandTotalInr += totals.totalEstimatedCostInr;
    }
    return {
      ...sv,
      totals,
    };
  });

  return {
    totalCount: items.length,
    selectedCount: selected.length,
    selectedNames: selected.map((s) => s.name),
    totalSeatingCapacity,
    totalUsableAreaSqFt,
    totalTentAreaSqFt,
    totalParkingCars,
    totalAdditionalChairs,
    totalMensToilets,
    totalWomensToilets,
    totalGreenRooms,
    totalQuotedRentalInr: Math.round(totalQuotedRentalInr * 100) / 100,
    totalTaxesAndFeesInr: Math.round(totalTaxesAndFeesInr * 100) / 100,
    totalAddonCostsInr: Math.round(totalAddonCostsInr * 100) / 100,
    totalAdditionalCostInr:
      Math.round((totalAddonCostsInr + totalTaxesAndFeesInr) * 100) / 100,
    grandTotalInr: Math.round(grandTotalInr * 100) / 100,
    perSubVenue,
  };
}

export function formatInr(amount: number | string | null | undefined): string {
  const num =
    typeof amount === "string" ? Number(amount) : typeof amount === "number" ? amount : 0;
  if (!Number.isFinite(num)) return "₹0";
  return `₹${new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 0,
  }).format(Math.round(num))}`;
}
