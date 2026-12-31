export type SubVenueTypeCode = "INDOOR_HALL" | "EXHIBITION_HALL" | "OUTDOOR";

export const SUB_VENUE_TYPE_LABELS: Record<SubVenueTypeCode, string> = {
  INDOOR_HALL: "Indoor Hall / Auditorium",
  EXHIBITION_HALL: "Exhibition Hall",
  OUTDOOR: "Outdoor Ground / Open Area",
};

export interface DateRangeEntry {
  from: string;
  to: string;
}

export interface VenueGeneralDetails {
  inspectionDateTime?: string;
  availableDateFrom?: string;
  availableDateTo?: string;
  availableDateRanges?: DateRangeEntry[];
  contactPersonName?: string;
  contactPersonComments?: string;
  teamResponsiveness?: string;
  teamResponsivenessComments?: string;
  decisionMakerStatus?: string;
  decisionMakerComments?: string;
  availableDates?: string;
  availableDatesComments?: string;
  generalVenueComments?: string;
  submittedByName?: string;
  submittedByContact?: string;
  submissionDate?: string;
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
  /** When inputType === "inr", marks how this standalone figure rolls into totals */
  costBucket?: "rental" | "addon" | "taxes";
  /**
   * Standardized inline ₹ Cost (in Figures) paired directly with a facility/area question!
   * Stored under `responses[costKey].value` so every cost-bearing area has a uniform ₹ figures box.
   */
  costKey?: string;
  costLabel?: string;
  costPairBucket?: "rental" | "addon" | "taxes";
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
        helperText: "Enter area in figures (sq. ft.). If measured in sq. m., note in comments (1 sq. m. ≈ 10.76 sq. ft.).",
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
        label: "If multiple levels, are lifts / elevators available and accessible? (Note how many in comments)",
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
      {
        key: "lobbySecurityArea",
        label: "Is a designated lobby area available for departments and security check-in?",
        inputType: "dropdown",
        options: [
          "Yes — Spacious Lobby for Departments & Security Check-In",
          "Yes — Limited Lobby Space (Needs Flow Management)",
          "No Dedicated Lobby — Temporary Setup Required",
        ],
        allowComment: true,
      },
    ],
  },
  {
    id: "technical_structure",
    title: "2. Internet, AC, AV, Flooring, Lighting, Acoustics, Power & Roof (with ₹ Figures)",
    description: "Select facility status from dropdown and enter any additional cost in standard ₹ figures (leave 0 if included).",
    questions: [
      {
        key: "wifiAvailable",
        label: "Built-in Wi-Fi / Internet Access",
        inputType: "dropdown",
        options: [
          "Yes — High-speed Dedicated (Included)",
          "Yes — Basic / Paid Upgrade Required",
          "No — External Internet Setup Required",
        ],
        costKey: "costInternetInr",
        costLabel: "Additional Internet Cost (₹)",
        costPairBucket: "addon",
        allowComment: true,
      },
      {
        key: "acAvailable",
        label: "Air-Conditioning (capacity, coverage & condition)",
        inputType: "dropdown",
        options: [
          "Yes — Central AC (Included in Rent)",
          "Yes — Central AC (Charged Extra / Per Hour)",
          "Partial AC — Supplemental Cooling Needed",
          "No Air-Conditioning — External Cooling Needed",
        ],
        costKey: "costAcInr",
        costLabel: "Additional AC Cost (₹)",
        costPairBucket: "addon",
        allowComment: true,
      },
      {
        key: "audioPaAvailable",
        label: "Audio / Public-Address (PA) System",
        inputType: "dropdown",
        options: [
          "Yes — Event-Grade PA System (Included)",
          "Yes — Basic PA Only (Additional Sound Required)",
          "No — Full External Audio System Required",
        ],
        costKey: "costAudioInr",
        costLabel: "Additional Audio / PA Cost (₹)",
        costPairBucket: "addon",
        allowComment: true,
      },
      {
        key: "videoProjectionAvailable",
        label: "Video / Projection / LED Screen System",
        inputType: "dropdown",
        options: [
          "Yes — LED Screens / Projectors (Included)",
          "Yes — Basic Screens Only (Additional AV Needed)",
          "No — External LED / Video Setup Required",
        ],
        costKey: "costAvInr",
        costLabel: "Additional Video / AV Cost (₹)",
        costPairBucket: "addon",
        allowComment: true,
      },
      {
        key: "floorTypeCondition",
        label: "Floor Type, Matting & Floor Preparation",
        inputType: "dropdown",
        options: [
          "Tiles / Marble / Granite — Good Condition",
          "Concrete — Good Condition",
          "Carpeted / Matting — Good Condition",
          "Needs Carpet / Matting / Floor Preparation",
          "Other (specify in comments)",
        ],
        costKey: "costFlooringInr",
        costLabel: "Flooring / Matting Cost (₹)",
        costPairBucket: "addon",
        allowComment: true,
      },
      {
        key: "hallLighting",
        label: "Hall Lighting Adequacy & Condition",
        inputType: "dropdown",
        options: [
          "Yes — Adequate & Good Condition",
          "Partially Adequate — Extra Lights Needed",
          "Inadequate — Full Event Lighting Required",
        ],
        costKey: "costLightingInr",
        costLabel: "Additional Lighting Cost (₹)",
        costPairBucket: "addon",
        allowComment: true,
      },
      {
        key: "acousticsSoundproofing",
        label: "Acoustic Treatment / Soundproofing / Sound Panelling",
        inputType: "dropdown",
        options: [
          "Yes — Full Acoustic Treatment",
          "Partial Sound Panelling",
          "No — Echo Present (Acoustic Setup Needed)",
        ],
        costKey: "costAcousticsInr",
        costLabel: "Acoustic Treatment Cost (₹)",
        costPairBucket: "addon",
        allowComment: true,
      },
      {
        key: "powerBackup",
        label: "Power Backup / DG System (note kVA capacity in comments)",
        inputType: "dropdown",
        options: [
          "Yes — 100% DG Backup Included",
          "Yes — DG Available (Diesel / Per-Hour Extra)",
          "Partial Backup Only — Extra DG Hire Needed",
          "No Backup — External Generators Required",
        ],
        costKey: "costPowerBackupInr",
        costLabel: "Power Backup / DG Cost (₹)",
        costPairBucket: "addon",
        allowComment: true,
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
        label: "Overall Condition of Roof & Walls (repairs, cleaning or upgrades)",
        inputType: "dropdown",
        options: ["Excellent", "Good", "Fair — Minor Touch-up", "Poor — Repairs/Cleaning Needed"],
        costKey: "costRoofWallRepairsInr",
        costLabel: "Roof / Wall Upgrade Cost (₹)",
        costPairBucket: "addon",
        allowComment: true,
      },
    ],
  },
  {
    id: "seating_stage",
    title: "3. Seating Capacity, Chair Hire & Stage (with ₹ Figures)",
    description: "Fixed/movable seats, total LBD seating capacity, chair hire cost, and stage setup cost.",
    questions: [
      {
        key: "fixedSeatsAvailable",
        label: "Fixed Seats Available (note type & count in comments)",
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
        label: "Movable / Loose Chairs Available at Venue (note quantity & armrests)",
        inputType: "dropdown",
        options: [
          "Yes — With Armrests (Included)",
          "Yes — Without Armrests (Included)",
          "Available at Extra Rental",
          "No Movable Chairs Available",
        ],
        allowComment: true,
      },
      {
        key: "seatingCapacity",
        label: "Total Seating Capacity Achievable (LBD standard)",
        inputType: "number",
        unit: "pax",
        placeholder: "e.g. 4500",
        allowComment: true,
        metricKey: "seatingCapacity",
      },
      {
        key: "additionalChairsToHire",
        label: "Additional Chairs to Be Hired (Count & ₹ Hire Cost)",
        inputType: "number",
        unit: "chairs",
        placeholder: "e.g. 1500",
        costKey: "costChairHireInr",
        costLabel: "Chair Hire Cost (₹)",
        costPairBucket: "addon",
        allowComment: true,
        metricKey: "additionalChairs",
      },
      {
        key: "stageSizeMetres",
        label: "Stage size (length × breadth, in metres) — record calculated area in sq. m.",
        inputType: "text",
        placeholder: "e.g. 18m × 10m (180 sq. m.)",
        costKey: "costStageSetupInr",
        costLabel: "Stage Setup / Backdrop Cost (₹)",
        costPairBucket: "addon",
        allowComment: true,
      },
      {
        key: "stageFacingLights",
        label: "Stage-Facing / Focusing Lights",
        inputType: "dropdown",
        options: [
          "Yes — Adequate & Included",
          "Yes — Needs Additional Focusing Lights",
          "No — External Stage Lights Required",
        ],
        costKey: "costStageLightsInr",
        costLabel: "Stage Lights Cost (₹)",
        costPairBucket: "addon",
        allowComment: true,
      },
    ],
  },
  {
    id: "washrooms_rooms",
    title: "4. Toilets, Water, Green Rooms, Office & Storage Rooms (with ₹ Figures)",
    description: "Washroom counts, portable toilets, water, and ancillary room charges in ₹ figures.",
    questions: [
      {
        key: "mensToiletsCount",
        label: "Number of Men's Urinals & Toilets Available",
        inputType: "number",
        unit: "units",
        placeholder: "e.g. 24",
        allowComment: true,
        metricKey: "mensToilets",
      },
      {
        key: "womensToiletsCount",
        label: "Number of Women's Toilets Available",
        inputType: "number",
        unit: "units",
        placeholder: "e.g. 20",
        allowComment: true,
        metricKey: "womensToilets",
      },
      {
        key: "toiletCondition",
        label: "Overall Condition, Cleanliness & Accessibility of Toilets",
        inputType: "dropdown",
        options: ["Excellent", "Good", "Fair", "Poor"],
        allowComment: true,
      },
      {
        key: "portableToiletsSpace",
        label: "Additional Portable / Bio Toilets Placement & Cost",
        inputType: "dropdown",
        options: [
          "Not Required (Existing Toilets Sufficient)",
          "Required — Good Outdoor Space Adjacent to Hall",
          "Required — Limited Space Available",
        ],
        costKey: "costPortableToiletsInr",
        costLabel: "Portable / Bio Toilets Cost (₹)",
        costPairBucket: "addon",
        allowComment: true,
      },
      {
        key: "waterSupplyAvailable",
        label: "Water Supply Reliability & Tanker Cost",
        inputType: "dropdown",
        options: [
          "Yes — Continuous Reliable Supply (Included)",
          "Partial — Water Tanker Backup Needed",
          "No — Full Tanker Arrangement Required",
        ],
        costKey: "costWaterSupplyInr",
        costLabel: "Additional Water Cost (₹)",
        costPairBucket: "addon",
        allowComment: true,
      },
      {
        key: "greenRoomsCount",
        label: "Green Rooms Available (Count & Any Extra Charge)",
        inputType: "number",
        unit: "rooms",
        placeholder: "e.g. 2",
        costKey: "costGreenRoomsInr",
        costLabel: "Green Rooms Extra Cost (₹)",
        costPairBucket: "addon",
        allowComment: true,
        metricKey: "greenRooms",
      },
      {
        key: "additionalRoomsAvailable",
        label: "Additional Rooms (VIP / Dining / Prayer / Crew — note count in comments)",
        inputType: "dropdown",
        options: [
          "Yes — Included in Hall Rental",
          "Yes — Available at Extra Rental",
          "No Additional Rooms",
        ],
        costKey: "costAdditionalRoomsInr",
        costLabel: "Additional Rooms Rental (₹)",
        costPairBucket: "addon",
        allowComment: true,
      },
      {
        key: "officeConferenceRooms",
        label: "Office or Conference Rooms",
        inputType: "dropdown",
        options: [
          "Yes — Included in Rental",
          "Yes — Available at Extra Charge",
          "Not Available",
        ],
        costKey: "costOfficeRoomsInr",
        costLabel: "Office / Conf. Room Cost (₹)",
        costPairBucket: "addon",
        allowComment: true,
      },
      {
        key: "storageRooms",
        label: "Storage Rooms",
        inputType: "dropdown",
        options: [
          "Yes — Included in Rental",
          "Yes — Available at Extra Charge",
          "Not Available",
        ],
        costKey: "costStorageRoomsInr",
        costLabel: "Storage Room Cost (₹)",
        costPairBucket: "addon",
        allowComment: true,
      },
    ],
  },
  {
    id: "parking_safety_cleaning",
    title: "5. Drop-Off, Parking, Surroundings, Safety & Housekeeping (with ₹ Figures)",
    description: "Vehicle access, parking capacity & charges, safety equipment cost, and housekeeping cost.",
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
        label: "Car Parking Capacity (note 2-wheelers & buses in comments)",
        inputType: "number",
        unit: "cars",
        placeholder: "e.g. 800",
        allowComment: true,
        metricKey: "parkingCars",
      },
      {
        key: "additionalParkingLocation",
        label: "Overflow / Additional Parking & Parking Charges",
        inputType: "dropdown",
        options: [
          "Free On-Site Parking (Sufficient)",
          "Paid On-Site Parking",
          "Overflow Ground Nearby (Paid / Shuttle)",
          "External Parking Arrangement Needed",
        ],
        costKey: "costParkingInr",
        costLabel: "Estimated Parking Charges (₹)",
        costPairBucket: "addon",
        allowComment: true,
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
        label: "Designated emergency assembly point & evacuation plan",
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
        label: "Fire, First-Aid & Safety Equipment",
        inputType: "dropdown",
        options: [
          "Complete Hydrants, Extinguishers & First-Aid (Included)",
          "Basic Extinguishers Only (Supplement Needed)",
          "Inadequate — Full Safety Setup Required",
        ],
        costKey: "costSafetyEquipmentInr",
        costLabel: "Safety / Fire / Medical Cost (₹)",
        costPairBucket: "addon",
        allowComment: true,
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
        label: "Cleaning, Housekeeping & Waste Management (pre, during & post event)",
        inputType: "dropdown",
        options: [
          "Managed by Venue Staff (Included)",
          "Managed by Venue Staff (Charged Extra)",
          "External Housekeeping & Waste Agency Required",
        ],
        costKey: "costCleaningWasteInr",
        costLabel: "Cleaning & Waste Cost (₹)",
        costPairBucket: "addon",
        allowComment: true,
      },
    ],
  },
  {
    id: "rental_summary",
    title: "6. Venue Rental, Setup Days, Taxes & Final Evaluation (₹ Figures)",
    description: "Quoted 3-day net rental, setup/vacate day charges, taxes/fees, and pros/cons.",
    questions: [
      {
        key: "quotedRentalInr",
        label: "Quoted Net Venue Rental for 3 Event Days (Excluding Setup & Dismantling) (₹ Figures)",
        inputType: "inr",
        unit: "₹",
        placeholder: "e.g. 15,00,000",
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
        key: "setupDaysBefore",
        label: "Pre-Event Setup Access Days (and any extra setup-day rental in ₹)",
        inputType: "dropdown",
        options: [
          "Same Day Only",
          "1 Day Before (Free / Included)",
          "1 Day Before (Paid Setup Rent)",
          "2 Days Before (Free / Included)",
          "2+ Days Before (Paid Setup Rent)",
        ],
        costKey: "costSetupDaysInr",
        costLabel: "Setup Days Extra Charge (₹)",
        costPairBucket: "addon",
        allowComment: true,
      },
      {
        key: "vacateDaysAfter",
        label: "Post-Event Dismantling / Vacate Days (and any extra charge in ₹)",
        inputType: "dropdown",
        options: [
          "Same Night After Event (Included)",
          "Next Morning / 1 Day After (Included)",
          "1+ Day After (Paid Holdover Charge)",
        ],
        costKey: "costVacateDaysInr",
        costLabel: "Dismantling / Holdover Cost (₹)",
        costPairBucket: "addon",
        allowComment: true,
      },
      {
        key: "taxesDepositsChargesInr",
        label: "Taxes (GST), Service Charges & Non-Refundable Venue Fees (₹ Figures)",
        helperText: "Enter GST + service charges in ₹ figures. Note any refundable security deposit in comments.",
        inputType: "inr",
        unit: "₹",
        placeholder: "e.g. 2,70,000",
        allowComment: true,
        costBucket: "taxes",
      },
      {
        key: "costOtherMiscInr",
        label: "Any Other Area / Miscellaneous Requirement Cost (₹ Figures)",
        helperText: "Use this if any additional area/item cost needs to be added (specify details in comments).",
        inputType: "inr",
        unit: "₹",
        placeholder: "0",
        allowComment: true,
        costBucket: "addon",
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
  {
    id: "ic2028_additional",
    title: "7. Additional Checklist Items (IC 2028 Contract Representative Checks)",
    description: "Accessibility for elderly attendees, satellite connectivity, seat types, govt grants/concessions, and HQ reporting.",
    questions: [
      {
        key: "elderlyAccessibility",
        label: "Flat-floor accessibility, safety, ease of movement and comfort for elderly attendees",
        inputType: "dropdown",
        options: [
          "Excellent — Fully Flat-Floor & Elderly-Friendly",
          "Good — Ramps, Lifts & Smooth Access",
          "Moderate — Some Stairs / Longer Walks",
          "Poor — Difficult for Elderly / Mobility-Impaired",
        ],
        allowComment: true,
      },
      {
        key: "satelliteConnectivity",
        label: "Satellite locations / additional convention site connectivity & transmission",
        inputType: "dropdown",
        options: [
          "Not Required — Single Main Venue Sufficient",
          "Yes — Satellite Sites Can Be Connected (Note sites & capacity in comments)",
          "External Transmission / Fiber Link Setup Required",
        ],
        costKey: "costSatelliteTechInr",
        costLabel: "Satellite Transmission Cost (₹)",
        costPairBucket: "addon",
        allowComment: true,
      },
      {
        key: "seatingTypesWithBacks",
        label: "Seating types & back support (bucket, bench, folding — note quantities with/without backs in comments)",
        inputType: "dropdown",
        options: [
          "100% Chairs / Seats With Backs",
          "Mix of Fixed / Bucket & Folding Chairs (Note counts in comments)",
          "Includes Bench / Backless Seating (Specify count in comments)",
        ],
        allowComment: true,
      },
      {
        key: "attendeeComfort",
        label: "Overall attendee comfort (seating, temperature, air circulation & facilities)",
        inputType: "dropdown",
        options: ["Excellent", "Good", "Fair", "Poor"],
        allowComment: true,
      },
      {
        key: "govtGrantsSupport",
        label: "Government / Ministry of Tourism / CVB grants, incentives or subsidies investigated",
        helperText: "Note organization, contact, eligibility, deadline & follow-up status in comments.",
        inputType: "dropdown",
        options: [
          "Yes — Grant / Incentive Opportunity Identified",
          "In Progress — Authorities Contacted",
          "No Grants / Subsidies Available",
          "Not Yet Investigated",
        ],
        allowComment: true,
      },
      {
        key: "concessionsExplored",
        label: "Favorable rental terms, discounts or concessions explored (without binding commitments)",
        inputType: "dropdown",
        options: [
          "Yes — Non-Binding Discounts / Concessions Offered",
          "Under Discussion (Non-Binding)",
          "Standard Published Rates Only",
        ],
        allowComment: true,
      },
      {
        key: "photosLabelledForHq",
        label: "Photographs of overall facility, seating & key areas labelled and linked for Headquarters",
        inputType: "dropdown",
        options: [
          "Yes — Taken, Labelled & Uploaded to Photos Tab",
          "Taken — Pending Labelling / Upload",
          "Pending",
        ],
        allowComment: true,
      },
      {
        key: "documentedForIccHq",
        label: "Complete survey findings, comparisons & outstanding questions documented for ICC & Headquarters",
        inputType: "dropdown",
        options: [
          "Yes — Complete & Ready for ICC / HQ Review",
          "In Progress",
          "Pending",
        ],
        allowComment: true,
      },
    ],
  },
];

export const OUTDOOR_SECTIONS: SubVenueSection[] = [
  {
    id: "ground_tent",
    title: "1. Ground Area, Surface & German Tent / Structure (with ₹ Figures)",
    description: "Usable ground dimensions, ground levelling/flooring cost, and German tent cost in ₹ figures.",
    questions: [
      {
        key: "usableAreaSqFt",
        label: "Total Usable Ground Area in sq. ft. (note length × breadth in comments)",
        inputType: "number",
        unit: "sq. ft.",
        placeholder: "e.g. 120000",
        allowComment: true,
        metricKey: "usableAreaSqFt",
      },
      {
        key: "groundSurfaceType",
        label: "Ground Surface Type, Evenness & Ground Preparation / Flooring Cost",
        inputType: "dropdown",
        options: [
          "Level sand / soil — Even & Suitable",
          "Paving tiles — Even & Suitable",
          "Concrete — Even & Suitable",
          "Turf / Grass — Even",
          "Uneven Surface — Levelling / Flooring Required",
          "Other (specify in comments)",
        ],
        costKey: "costGroundPrepInr",
        costLabel: "Ground Prep / Flooring Cost (₹)",
        costPairBucket: "addon",
        allowComment: true,
      },
      {
        key: "germanTentAreaSqFt",
        label: "Proposed German Tent / Covered Area (sq. ft. & Tent Cost in ₹)",
        inputType: "number",
        unit: "sq. ft.",
        placeholder: "e.g. 80000",
        costKey: "costGermanTentInr",
        costLabel: "German Tent / Hanger Cost (₹)",
        costPairBucket: "addon",
        allowComment: true,
        metricKey: "tentAreaSqFt",
      },
    ],
  },
  {
    id: "outdoor_toilets_water",
    title: "2. Toilets, Portable Bio-Toilets & Water Supply (with ₹ Figures)",
    description: "Permanent toilets on ground, portable bio-toilet cost, and water supply cost in ₹ figures.",
    questions: [
      {
        key: "mensToiletsCount",
        label: "Permanent Men's Urinals & Toilets Available on Site",
        inputType: "number",
        unit: "units",
        placeholder: "e.g. 10",
        allowComment: true,
        metricKey: "mensToilets",
      },
      {
        key: "womensToiletsCount",
        label: "Permanent Women's Toilets Available on Site",
        inputType: "number",
        unit: "units",
        placeholder: "e.g. 10",
        allowComment: true,
        metricKey: "womensToilets",
      },
      {
        key: "toiletCondition",
        label: "Overall Condition, Cleanliness & Accessibility of Existing Toilets",
        inputType: "dropdown",
        options: ["Excellent", "Good", "Fair", "Poor", "No Permanent Toilets On-Site"],
        allowComment: true,
      },
      {
        key: "portableToiletsPlan",
        label: "Portable / Bio Toilets Required & Cost",
        inputType: "dropdown",
        options: [
          "Yes — Full Bio-Toilet Bank Required (Note count & spot in comments)",
          "Yes — Supplemental Bio-Toilets Required",
          "Not Required",
        ],
        costKey: "costPortableToiletsInr",
        costLabel: "Portable / Bio Toilets Cost (₹)",
        costPairBucket: "addon",
        allowComment: true,
      },
      {
        key: "waterSupplyAvailable",
        label: "Water Supply Arrangement & Tanker Cost",
        inputType: "dropdown",
        options: [
          "Yes — Reliable On-Site Water Connection",
          "Limited — Water Tankers Required",
          "No — Full Tanker Arrangement Needed",
        ],
        costKey: "costWaterSupplyInr",
        costLabel: "Water Supply / Tanker Cost (₹)",
        costPairBucket: "addon",
        allowComment: true,
      },
    ],
  },
  {
    id: "outdoor_technical",
    title: "3. Tent AC, Internet, Audio, Video, Acoustics, Lighting & Power (with ₹ Figures)",
    description: "Select technical arrangement and enter estimated cost in standard ₹ figures.",
    questions: [
      {
        key: "tentAcArrangement",
        label: "Air-Conditioning / Cooling for Tent & Covered Area",
        inputType: "dropdown",
        options: [
          "Package / Ductable AC Units Proposed",
          "Air Coolers / Industrial Fans Proposed",
          "Open Ventilation (No AC)",
        ],
        costKey: "costAcInr",
        costLabel: "Air-Conditioning Cost (₹)",
        costPairBucket: "addon",
        allowComment: true,
      },
      {
        key: "internetArrangement",
        label: "Internet / Wi-Fi Arrangement",
        inputType: "dropdown",
        options: [
          "Temporary Fiber Leased Line Proposed",
          "Venue Fiber / Wi-Fi Available",
          "Multi-SIM 5G Bonding Router Proposed",
        ],
        costKey: "costInternetInr",
        costLabel: "Internet Access Cost (₹)",
        costPairBucket: "addon",
        allowComment: true,
      },
      {
        key: "audioArrangement",
        label: "Audio / Public-Address (PA) System",
        inputType: "dropdown",
        options: [
          "Outdoor Line-Array PA + Delay Towers Proposed",
          "Standard PA System Proposed",
          "Venue Audio Available",
        ],
        costKey: "costAudioInr",
        costLabel: "Audio System Cost (₹)",
        costPairBucket: "addon",
        allowComment: true,
      },
      {
        key: "videoArrangement",
        label: "Video / Projection / LED Wall System",
        inputType: "dropdown",
        options: [
          "Daylight-Bright Outdoor LED Walls Proposed",
          "Projection Screens inside Tent",
          "Not Required",
        ],
        costKey: "costVideoInr",
        costLabel: "Video / LED System Cost (₹)",
        costPairBucket: "addon",
        allowComment: true,
      },
      {
        key: "acousticTreatment",
        label: "Acoustic Treatment / Sound Panelling",
        inputType: "dropdown",
        options: [
          "Tent Fabric Lining / Acoustic Draping Proposed",
          "Directional Delay Speakers Only (No Panelling)",
          "Noise Barrier Required Near Boundary",
        ],
        costKey: "costAcousticsInr",
        costLabel: "Acoustic / Panelling Cost (₹)",
        costPairBucket: "addon",
        allowComment: true,
      },
      {
        key: "lightingArrangement",
        label: "Lighting for Ground, Tent, Pathways & Stage",
        inputType: "dropdown",
        options: [
          "Full Tent, Stage & Perimeter Tower Lighting Proposed",
          "Venue Floodlights + Extra Tent/Stage Lighting",
        ],
        costKey: "costLightingInr",
        costLabel: "Lighting Cost (₹)",
        costPairBucket: "addon",
        allowComment: true,
      },
      {
        key: "powerBackup",
        label: "Power & Synchronized Silent DG Backup (note kVA capacity in comments)",
        inputType: "dropdown",
        options: [
          "Synchronized Silent DG Fleet (100% Event Load)",
          "Grid Power + DG Backup Available On-Site",
          "Hybrid Grid + Hired Silent DGs",
        ],
        costKey: "costPowerBackupInr",
        costLabel: "Power / DG & Fuel Cost (₹)",
        costPairBucket: "addon",
        allowComment: true,
      },
    ],
  },
  {
    id: "outdoor_seating_stage",
    title: "4. Seating Capacity, Chair Hire & Stage Construction (with ₹ Figures)",
    description: "Planned seating capacity, chair hire cost, and stage fabrication cost in ₹ figures.",
    questions: [
      {
        key: "seatingCapacity",
        label: "Total Seating Capacity Planned for This Outdoor Venue",
        inputType: "number",
        unit: "pax",
        placeholder: "e.g. 10000",
        allowComment: true,
        metricKey: "seatingCapacity",
      },
      {
        key: "additionalChairsToHire",
        label: "Chairs to Be Hired (Count & ₹ Chair Hire Cost — note armrests in comments)",
        inputType: "number",
        unit: "chairs",
        placeholder: "e.g. 10000",
        costKey: "costChairHireInr",
        costLabel: "Chair Hire Cost (₹)",
        costPairBucket: "addon",
        allowComment: true,
        metricKey: "additionalChairs",
      },
      {
        key: "stageSizeSqFt",
        label: "Proposed Stage Size (length × breadth, in metres) — record calculated area in sq. m.",
        inputType: "text",
        placeholder: "e.g. 20m × 12m (240 sq. m.)",
        allowComment: true,
      },
      {
        key: "stageConstruction",
        label: "Stage Construction, Covering & Finishing",
        inputType: "dropdown",
        options: [
          "Fabricated Steel/Wood Stage + Truss Roof + Carpeting",
          "Stage Inside Main German Tent (No Separate Roof)",
          "Existing Permanent Outdoor Stage + Finishing",
        ],
        costKey: "costStageSetupInr",
        costLabel: "Stage Construction Cost (₹)",
        costPairBucket: "addon",
        allowComment: true,
      },
    ],
  },
  {
    id: "outdoor_parking_safety",
    title: "5. Parking, Temporary Cabins/Rooms, Safety & Housekeeping (with ₹ Figures)",
    description: "Drop-off, parking charges, portable office/green/storage cabins, safety, and cleaning costs.",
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
        label: "Car Parking Capacity (note 2-wheelers & buses in comments)",
        inputType: "number",
        unit: "cars",
        placeholder: "e.g. 1500",
        allowComment: true,
        metricKey: "parkingCars",
      },
      {
        key: "additionalParkingLocation",
        label: "Overflow Parking Arrangement & Parking Charges",
        inputType: "dropdown",
        options: [
          "Free On-Site Parking (Sufficient)",
          "Paid On-Site Parking",
          "Nearby Ground Available (Paid / Shuttle)",
          "External Ground Coordination Required",
        ],
        costKey: "costParkingInr",
        costLabel: "Parking / Ground Charges (₹)",
        costPairBucket: "addon",
        allowComment: true,
      },
      {
        key: "officeConferenceRooms",
        label: "Office, Green & Conference Rooms / Portable AC Cabins",
        inputType: "dropdown",
        options: [
          "Permanent Rooms Available (Included)",
          "Permanent Rooms Available (Extra Charge)",
          "Portable AC Cabins / Pagodas Required",
        ],
        costKey: "costOfficeRoomsInr",
        costLabel: "Office / Green Cabins Cost (₹)",
        costPairBucket: "addon",
        allowComment: true,
      },
      {
        key: "storageRooms",
        label: "Storage Rooms / Temporary Storage Tent or Container",
        inputType: "dropdown",
        options: [
          "Permanent Storage Available (Included)",
          "Temporary Storage Pagoda / Container Needed",
          "Not Required",
        ],
        costKey: "costStorageRoomsInr",
        costLabel: "Storage Tent / Room Cost (₹)",
        costPairBucket: "addon",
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
        label: "Fire, First-Aid, Ambulance & Safety Equipment",
        inputType: "dropdown",
        options: [
          "Standby Fire Tender + Extinguishers + First-Aid Tent Planned",
          "On-Site Equipment Available (Needs Supplement)",
        ],
        costKey: "costSafetyEquipmentInr",
        costLabel: "Fire / Safety / Medical Cost (₹)",
        costPairBucket: "addon",
        allowComment: true,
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
        label: "Cleaning, Housekeeping & Waste Management (pre, during & post event)",
        inputType: "dropdown",
        options: [
          "External Housekeeping & Waste Agency Planned",
          "Managed by Ground Owner (Included)",
          "Managed by Ground Owner (Extra Cost)",
        ],
        costKey: "costCleaningWasteInr",
        costLabel: "Cleaning & Waste Cost (₹)",
        costPairBucket: "addon",
        allowComment: true,
      },
    ],
  },
  {
    id: "outdoor_rental_summary",
    title: "6. Ground Rental, Setup Days, Taxes & Final Evaluation (₹ Figures)",
    description: "Quoted 3-day ground rental, setup/dismantling charges, taxes/fees, and pros/cons.",
    questions: [
      {
        key: "quotedRentalInr",
        label: "Quoted Net Venue / Ground Rental for 3 Event Days (Excluding Setup & Dismantling) (₹ Figures)",
        inputType: "inr",
        unit: "₹",
        placeholder: "e.g. 8,00,000",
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
        key: "setupDaysBefore",
        label: "Setup Access: Days Before Event Site Can Be Accessed (and Separate Setup Cost in ₹)",
        inputType: "dropdown",
        options: [
          "1–2 Days Before (Included)",
          "3–5 Days Before (Included for Tent Setup)",
          "Extra Setup Days Charged Separately",
        ],
        costKey: "costSetupDaysInr",
        costLabel: "Setup Days Extra Rent (₹)",
        costPairBucket: "addon",
        allowComment: true,
      },
      {
        key: "vacateDaysAfter",
        label: "Dismantling & Handover: When Site Must Be Vacated (and Any Additional Charges in ₹)",
        inputType: "dropdown",
        options: [
          "1 Day After Event (Included)",
          "2 Days After Event (Included for Tent Dismantling)",
          "Extra Dismantling / Holdover Days Charged Separately",
        ],
        costKey: "costVacateDaysInr",
        costLabel: "Dismantling / Holdover Cost (₹)",
        costPairBucket: "addon",
        allowComment: true,
      },
      {
        key: "taxesDepositsChargesInr",
        label: "Taxes (GST), Municipal Fees & Non-Refundable Charges (₹ Figures)",
        helperText: "Enter GST + municipal/service charges in ₹ figures. Note refundable deposit in comments.",
        inputType: "inr",
        unit: "₹",
        placeholder: "e.g. 1,44,000",
        allowComment: true,
        costBucket: "taxes",
      },
      {
        key: "costOtherMiscInr",
        label: "Any Other Area / Miscellaneous Requirement Cost (₹ Figures)",
        helperText: "Use this if any other outdoor area/barricading/permission cost needs to be added.",
        inputType: "inr",
        unit: "₹",
        placeholder: "0",
        allowComment: true,
        costBucket: "addon",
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
        placeholder: "List strengths (e.g. scalable open span, highway access, ample parking)...",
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
  {
    id: "outdoor_ic2028_additional",
    title: "7. Additional Checklist Items (IC 2028 Contract Representative Checks)",
    description: "Accessibility for elderly attendees, satellite connectivity, seat types, govt grants/concessions, and HQ reporting.",
    questions: [
      {
        key: "elderlyAccessibility",
        label: "Flat-floor accessibility, safety, ease of movement and comfort for elderly attendees",
        inputType: "dropdown",
        options: [
          "Excellent — Level Ground & Smooth Pathways",
          "Good — Paved / Matted Access Routes Planned",
          "Moderate — Long Walks / Uneven Patches",
          "Poor — Difficult for Elderly / Mobility-Impaired",
        ],
        allowComment: true,
      },
      {
        key: "satelliteConnectivity",
        label: "Satellite locations / additional convention site connectivity & transmission",
        inputType: "dropdown",
        options: [
          "Not Required — Single Main Venue Sufficient",
          "Yes — Satellite Sites Can Be Connected (Note sites & capacity in comments)",
          "External Transmission / Fiber Link Setup Required",
        ],
        costKey: "costSatelliteTechInr",
        costLabel: "Satellite Transmission Cost (₹)",
        costPairBucket: "addon",
        allowComment: true,
      },
      {
        key: "seatingTypesWithBacks",
        label: "Seating types & back support (folding chairs with/without backs — note quantities in comments)",
        inputType: "dropdown",
        options: [
          "100% Hired Chairs With Backs",
          "Mix of Chair Types (Note counts in comments)",
          "Includes Backless Seating (Specify count in comments)",
        ],
        allowComment: true,
      },
      {
        key: "attendeeComfort",
        label: "Overall attendee comfort (seating, tent cooling, circulation & facilities)",
        inputType: "dropdown",
        options: ["Excellent", "Good", "Fair", "Poor"],
        allowComment: true,
      },
      {
        key: "govtGrantsSupport",
        label: "Government / Ministry of Tourism / CVB grants, incentives or subsidies investigated",
        helperText: "Note organization, contact, eligibility, deadline & follow-up status in comments.",
        inputType: "dropdown",
        options: [
          "Yes — Grant / Incentive Opportunity Identified",
          "In Progress — Authorities Contacted",
          "No Grants / Subsidies Available",
          "Not Yet Investigated",
        ],
        allowComment: true,
      },
      {
        key: "concessionsExplored",
        label: "Favorable rental terms, discounts or concessions explored (without binding commitments)",
        inputType: "dropdown",
        options: [
          "Yes — Non-Binding Discounts / Concessions Offered",
          "Under Discussion (Non-Binding)",
          "Standard Published Rates Only",
        ],
        allowComment: true,
      },
      {
        key: "photosLabelledForHq",
        label: "Photographs of overall ground, tent site & key areas labelled and linked for Headquarters",
        inputType: "dropdown",
        options: [
          "Yes — Taken, Labelled & Uploaded to Photos Tab",
          "Taken — Pending Labelling / Upload",
          "Pending",
        ],
        allowComment: true,
      },
      {
        key: "documentedForIccHq",
        label: "Complete survey findings, comparisons & outstanding questions documented for ICC & Headquarters",
        inputType: "dropdown",
        options: [
          "Yes — Complete & Ready for ICC / HQ Review",
          "In Progress",
          "Pending",
        ],
        allowComment: true,
      },
    ],
  },
];

export function getSectionsForSubVenueType(type: SubVenueTypeCode): SubVenueSection[] {
  return type === "OUTDOOR" ? OUTDOOR_SECTIONS : INDOOR_EXHIBITION_SECTIONS;
}

/**
 * Sanitizes a user-typed numeric or numeric-range string (e.g. "600", "600-650", "4.5-5.5")
 * while keeping at most one hyphen so users can enter either a fixed number or a range.
 */
export function sanitizeNumericRangeInput(raw: string, allowDecimal = true): string {
  const allowedPattern = allowDecimal ? /[^0-9.-]/g : /[^0-9-]/g;
  const stripped = raw.replace(allowedPattern, "");
  const dashIdx = stripped.indexOf("-");
  if (dashIdx === -1) return stripped;
  const left = stripped.slice(0, dashIdx);
  const right = stripped.slice(dashIdx + 1).replace(/-/g, "");
  return `${left}-${right}`;
}

function parseSinglePositiveNumber(raw: string): number {
  const cleaned = raw.replace(/[^0-9.]/g, "").trim();
  if (!cleaned) return 0;
  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 ? num : 0;
}

export function parseDigitsNumber(val: string | number | null | undefined): number {
  if (val === null || val === undefined || val === "") return 0;
  const str = String(val).trim();
  if (!str) return 0;

  // Support numeric ranges like "600-650", "600 - 650", or "12,00,000-15,00,000"
  if (str.includes("-")) {
    const [leftRaw = "", rightRaw = ""] = str.split("-", 2);
    const left = parseSinglePositiveNumber(leftRaw);
    const right = parseSinglePositiveNumber(rightRaw);
    if (left > 0 && right > 0) {
      return Math.round(((left + right) / 2) * 100) / 100;
    }
    return left > 0 ? left : right;
  }

  return parseSinglePositiveNumber(str);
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
  const seenCostKeys = new Set<string>();
  const costBreakdown: Array<{ key: string; label: string; amountInr: number }> = [];

  function addCostBucket(
    key: string,
    label: string,
    bucket: "rental" | "addon" | "taxes",
    rawVal: string | number | null | undefined
  ) {
    if (seenCostKeys.has(key)) return;
    seenCostKeys.add(key);
    const amt = Math.round(parseDigitsNumber(rawVal) * 100) / 100;
    if (bucket === "rental") quotedRentalInr += amt;
    else if (bucket === "taxes") taxesAndFeesInr += amt;
    else addonCostsInr += amt;
    if (amt > 0) {
      costBreakdown.push({ key, label, amountInr: amt });
    }
  }

  for (const section of sections) {
    for (const q of section.questions) {
      totalQuestions += 1;
      const entry = safeResponses[q.key];
      const rawVal = entry?.value;
      const costEntry = q.costKey ? safeResponses[q.costKey] : undefined;
      const hasCostVal =
        costEntry?.value !== undefined &&
        costEntry?.value !== null &&
        String(costEntry.value).trim() !== "";
      const hasVal = rawVal !== undefined && rawVal !== null && String(rawVal).trim() !== "";
      const hasComment = Boolean(entry?.comment && entry.comment.trim() !== "");
      if (hasVal || hasComment || hasCostVal) {
        answeredCount += 1;
      }

      if (q.metricKey) {
        const n = parseDigitsNumber(rawVal);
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
        addCostBucket(q.key, q.label, q.costBucket, rawVal);
      }

      if (q.costKey) {
        addCostBucket(
          q.costKey,
          q.costLabel ?? `${q.label} (₹)`,
          q.costPairBucket ?? "addon",
          costEntry?.value
        );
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
  const num = parseDigitsNumber(amount);
  return `₹${new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 0,
  }).format(Math.round(num))}`;
}

/**
 * Formats a raw numeric value as standard Indian comma-separated figures (e.g. "15,00,000")
 * for display inside ₹ Figures input boxes.
 */
function formatSingleIndianInt(raw: string): string {
  const cleaned = raw.replace(/[^0-9]/g, "");
  if (!cleaned) return "";
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return "";
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(num);
}

export function formatIndianFigures(val: string | number | null | undefined): string {
  if (val === null || val === undefined || val === "") return "";
  const str = String(val);
  if (str.includes("-")) {
    const dashIdx = str.indexOf("-");
    const leftFmt = formatSingleIndianInt(str.slice(0, dashIdx));
    const rightRaw = str.slice(dashIdx + 1).replace(/-/g, "");
    const rightFmt = formatSingleIndianInt(rightRaw);
    return `${leftFmt}-${rightFmt}`;
  }
  return formatSingleIndianInt(str);
}

function formatSingleInrScale(num: number): string | null {
  if (num <= 0) return null;
  if (num >= 10000000) {
    return `₹ ${(num / 10000000).toFixed(2)} Crore`;
  }
  if (num >= 100000) {
    return `₹ ${(num / 100000).toFixed(2)} Lakh`;
  }
  return `₹ ${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(num)}`;
}

/**
 * Short human-readable Indian scale helper (e.g. "15.00 Lakh" or "12.00 Lakh – 15.00 Lakh")
 * shown beneath ₹ figure inputs so field inspectors never mis-type zeros.
 */
export function formatInrScaleHint(val: string | number | null | undefined): string | null {
  if (val === null || val === undefined || val === "") return null;
  const str = String(val).trim();
  if (str.includes("-")) {
    const [leftRaw = "", rightRaw = ""] = str.split("-", 2);
    const left = parseSinglePositiveNumber(leftRaw);
    const right = parseSinglePositiveNumber(rightRaw);
    const leftHint = formatSingleInrScale(left);
    const rightHint = formatSingleInrScale(right);
    if (leftHint && rightHint) return `${leftHint} – ${rightHint}`;
    return leftHint ?? rightHint;
  }
  return formatSingleInrScale(parseSinglePositiveNumber(str));
}
