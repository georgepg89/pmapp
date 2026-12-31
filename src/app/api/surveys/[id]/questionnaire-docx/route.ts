import { NextRequest, NextResponse } from "next/server";
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Packer,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import { requireSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/authz/permissions";
import { prisma } from "@/lib/db/prisma";
import { formatDateTimeIST } from "@/lib/utils";
import {
  formatInr,
  type SubVenueAnswerEntry,
  type SubVenueResponsesMap,
  type VenueGeneralDetails,
} from "@/modules/surveys/sub-venue-spec";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NAVY = "1E3A5F";
const TEAL = "2B5B6C";
const SLATE = "475569";
const BORDER_GRAY = "CBD5E1";
const BOX_BG = "F8FAFC";

function ans(entry: SubVenueAnswerEntry | undefined): string {
  if (!entry) return "";
  const v = entry.value !== undefined && entry.value !== null ? String(entry.value).trim() : "";
  const c = entry.comment ? entry.comment.trim() : "";
  if (v && c && v !== c) return `${v}\nComments: ${c}`;
  return v || c || "";
}

function sectionHeading(title: string): Paragraph {
  return new Paragraph({
    spacing: { before: 260, after: 110 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: TEAL } },
    children: [
      new TextRun({ text: title, bold: true, size: 24, color: TEAL, font: "Calibri" }),
    ],
  });
}

function questionBlock(label: string, answer: string, checkboxLine?: string): (Paragraph | Table)[] {
  const nodes: (Paragraph | Table)[] = [
    new Paragraph({
      spacing: { before: 150, after: checkboxLine ? 50 : 70 },
      children: [
        new TextRun({ text: label, bold: true, size: 20, color: "0F172A", font: "Calibri" }),
      ],
    }),
  ];

  if (checkboxLine) {
    nodes.push(
      new Paragraph({
        spacing: { before: 0, after: 70 },
        children: [
          new TextRun({ text: checkboxLine, size: 20, color: "1E293B", font: "Calibri" }),
        ],
      })
    );
  }

  const lines = (answer || "—").split(/\r?\n/);
  nodes.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 100, type: WidthType.PERCENTAGE },
              shading: { fill: BOX_BG, type: ShadingType.CLEAR },
              margins: { top: 90, bottom: 90, left: 130, right: 130 },
              borders: {
                top: { style: BorderStyle.SINGLE, size: 4, color: BORDER_GRAY },
                bottom: { style: BorderStyle.SINGLE, size: 4, color: BORDER_GRAY },
                left: { style: BorderStyle.SINGLE, size: 4, color: BORDER_GRAY },
                right: { style: BorderStyle.SINGLE, size: 4, color: BORDER_GRAY },
              },
              children: lines.map(
                (line) =>
                  new Paragraph({
                    spacing: { before: 30, after: 30 },
                    children: [
                      new TextRun({
                        text: line || " ",
                        size: 20,
                        color: answer ? "0F172A" : "94A3B8",
                        font: "Calibri",
                      }),
                    ],
                  })
              ),
            }),
          ],
        }),
      ],
    })
  );

  return nodes;
}

function venueTypeCheckboxes(subType?: string, fallbackVenueType?: string): string {
  const isIndoor = subType === "INDOOR_HALL" || (!subType && fallbackVenueType !== "OUTDOOR");
  const isExh = subType === "EXHIBITION_HALL";
  const isOut = subType === "OUTDOOR" || (!subType && fallbackVenueType === "OUTDOOR");
  return `${isIndoor ? "☑" : "☐"} Indoor     ${isExh ? "☑" : "☐"} Exhibition Hall     ${isOut ? "☑" : "☐"} Outdoor`;
}

function layoutCheckboxes(val: string): string {
  const lower = val.toLowerCase();
  const s = lower.includes("single");
  const m = lower.includes("multiple") || lower.includes("balcony");
  const t = lower.includes("theat");
  const o = Boolean(val) && !s && !m && !t;
  return `${s ? "☑" : "☐"} Single level     ${m ? "☑" : "☐"} Multiple levels / balcony     ${t ? "☑" : "☐"} Theater-style     ${o ? "☑" : "☐"} Other`;
}

function roofCheckboxes(val: string): string {
  const lower = val.toLowerCase();
  const c = lower.includes("concrete");
  const s = lower.includes("sheet") || lower.includes("metal");
  const o = Boolean(val) && !c && !s;
  return `${c ? "☑" : "☐"} Concrete     ${s ? "☑" : "☐"} Sheet / metal     ${o ? "☑" : "☐"} Other`;
}

function conditionCheckboxes(val: string): string {
  const lower = val.toLowerCase();
  return `${lower.includes("poor") ? "☑" : "☐"} Poor     ${lower.includes("fair") ? "☑" : "☐"} Fair     ${lower.includes("good") ? "☑" : "☐"} Good     ${lower.includes("excellent") ? "☑" : "☐"} Excellent`;
}

function safeFileName(name: string): string {
  return (
    name
      .replace(/[^a-zA-Z0-9\s_-]/g, "")
      .trim()
      .replace(/\s+/g, "_")
      .slice(0, 60) || "Venue"
  );
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireSession();
    if (!hasPermission(actor, "survey:view")) {
      return NextResponse.json(
        { ok: false, error: { code: "FORBIDDEN", message: "Access denied" } },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const survey = await prisma.survey.findFirst({
      where: { id, deletedAt: null },
      include: {
        subVenues: {
          where: { deletedAt: null },
          orderBy: { sortOrder: "asc" },
        },
      },
    });

    if (!survey) {
      return NextResponse.json(
        { ok: false, error: { code: "NOT_FOUND", message: "Venue not found" } },
        { status: 404 }
      );
    }

    const general = (survey.inspectionDetails as VenueGeneralDetails | null) ?? {};
    const firstSub = survey.subVenues[0];
    const subVenuesToRender =
      survey.subVenues.length > 0
        ? survey.subVenues
        : [
            {
              name: "Sub Venue 1",
              subVenueType: survey.venueType === "OUTDOOR" ? "OUTDOOR" : "INDOOR_HALL",
              totalEstimatedCostInr: 0,
              responses: {} as SubVenueResponsesMap,
            },
          ];

    const availableDatesLabel =
      general.availableDateRanges && general.availableDateRanges.length > 0
        ? general.availableDateRanges
            .map((r) => (r.from && r.to ? `${r.from} to ${r.to}` : r.from || r.to))
            .filter(Boolean)
            .join("; ")
        : general.availableDates ||
          (general.availableDateFrom && general.availableDateTo
            ? `${general.availableDateFrom} to ${general.availableDateTo}`
            : general.availableDateFrom || "");

    const children: (Paragraph | Table)[] = [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 0, after: 80 },
        children: [
          new TextRun({
            text: "JW Event Questionnaire for Venue",
            bold: true,
            size: 34,
            color: NAVY,
            font: "Calibri",
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 0, after: 180 },
        children: [
          new TextRun({
            text: `${survey.referenceNo}   •   Generated: ${formatDateTimeIST(new Date())}`,
            size: 18,
            color: SLATE,
            font: "Calibri",
          }),
        ],
      }),

      sectionHeading("VENUE DETAILS"),
      ...questionBlock("Name of the venue:", survey.title),
      ...questionBlock("Venue address / location:", survey.address || survey.locationName),
      ...questionBlock(
        "Date and time of inspection:",
        general.inspectionDateTime || formatDateTimeIST(survey.surveyDate)
      ),
      ...questionBlock(
        "Name and designation of the person contacted:",
        [general.contactPersonName, general.contactPersonComments].filter(Boolean).join("\n")
      ),
      ...questionBlock("Which dates are available for the proposed event?", availableDatesLabel),
      ...questionBlock(
        "Venue type:",
        general.generalVenueComments || firstSub?.name || "",
        venueTypeCheckboxes(firstSub?.subVenueType, survey.venueType)
      ),
    ];

    subVenuesToRender.forEach((sv, idx) => {
      const r = (sv.responses as SubVenueResponsesMap | null) ?? {};
      const label = sv.name || `Sub Venue ${idx + 1}`;
      const totalEstimated =
        ans(r.venueQuestionnaireTotalCostInr) ||
        (Number(sv.totalEstimatedCostInr) > 0 ? formatInr(Number(sv.totalEstimatedCostInr)) : "");

      children.push(
        sectionHeading(`${label.toUpperCase()} (INDOOR / OUTDOOR / EXHIBITION HALL)`),
        ...questionBlock(
          "What is the total usable area of the venue? Please specify the unit (sq. ft. or sq. m.).",
          ans(r.usableAreaSqFt)
        ),
        ...questionBlock(
          "How many entry and exit doors are available?",
          ans(r.entryExitDoors)
        ),
        ...questionBlock(
          "What is the hall layout?",
          ans(r.hallLayout),
          layoutCheckboxes(String(r.hallLayout?.value ?? ""))
        ),
        ...questionBlock(
          "If the venue has multiple levels, are lifts or elevators available and accessible? If yes, how many lifts or elevators are available?",
          ans(r.liftsElevators)
        ),
        ...questionBlock("Is built-in Wi-Fi / internet access available?", ans(r.wifiAvailable)),
        ...questionBlock(
          "What is the additional cost, if any, for internet access?",
          ans(r.costInternetInr)
        ),
        ...questionBlock(
          "Is air-conditioning available? If yes, describe its capacity, coverage and present condition.",
          ans(r.acAvailable)
        ),
        ...questionBlock(
          "Is an audio / public-address system available? If yes, describe the equipment and its condition.",
          ans(r.audioPaAvailable)
        ),
        ...questionBlock(
          "Is a video / projection system available? If yes, describe the equipment and its condition.",
          ans(r.videoProjectionAvailable)
        ),
        ...questionBlock(
          "What is the floor type (concrete, tiles, matting or other), and what is its present condition?",
          ans(r.floorTypeCondition)
        ),
        ...questionBlock(
          "Is acoustic treatment or soundproofing / sound paneling available?",
          ans(r.acousticsSoundproofing)
        ),
        ...questionBlock(
          "Is a reliable power backup system available? If yes, specify its capacity and coverage.",
          ans(r.powerBackup)
        ),
        ...questionBlock(
          "What is the roof type?",
          ans(r.roofType),
          roofCheckboxes(String(r.roofType?.value ?? ""))
        ),
        ...questionBlock(
          "What is the overall condition of the roof and walls?",
          ans(r.roofWallsCondition),
          conditionCheckboxes(String(r.roofWallsCondition?.value ?? ""))
        ),
        ...questionBlock(
          "Are fixed seats available? If yes, specify the type (standard, bucket or push-back seats) and total number.",
          ans(r.fixedSeatsAvailable)
        ),
        ...questionBlock(
          "Are movable / loose chairs available? If yes, specify whether they have armrests and state the quantity.",
          ans(r.movableChairsAvailable)
        ),
        ...questionBlock("How many green rooms are available?", ans(r.greenRoomsCount)),
        ...questionBlock(
          "Are any additional rooms available? If yes, state the purpose, number and rental rate.",
          ans(r.additionalRoomsAvailable)
        ),
        ...questionBlock(
          "What is the stage size (length × breadth, in meters)? Record the calculated area in square meters.",
          ans(r.stageSizeMetres)
        ),
        ...questionBlock(
          "Are stage-facing / focusing lights available? If yes, describe their condition.",
          ans(r.stageFacingLights)
        ),
        ...questionBlock(
          "How many men's urinals and toilets are available?",
          ans(r.mensToiletsCount)
        ),
        ...questionBlock("How many women's toilets are available?", ans(r.womensToiletsCount)),
        ...questionBlock(
          "Where could additional portable toilets be installed, if required?",
          ans(r.portableToiletsSpace)
        ),
        ...questionBlock(
          "Is a reliable water supply available at the venue?",
          ans(r.waterSupplyAvailable)
        ),
        ...questionBlock(
          "Is there a designated lobby area available for departments and security check-in?",
          ans(r.lobbySecurityArea)
        ),
        ...questionBlock(
          "Are there suitable and safe designated areas for dropping off and picking up attendees?",
          ans(r.vehicleDropOff)
        ),
        ...questionBlock("How far is the parking area from the venue?", ans(r.parkingDistance)),
        ...questionBlock(
          "What is the parking capacity for cars, two-wheelers and buses?",
          ans(r.parkingCapacityCars)
        ),
        ...questionBlock(
          "If additional parking is required, where is it located and how far is it from the venue?",
          ans(r.additionalParkingLocation)
        ),
        ...questionBlock(
          "Are office or conference rooms available? If yes, provide details and any applicable charges.",
          ans(r.officeConferenceRooms)
        ),
        ...questionBlock(
          "Are storage rooms available? If yes, provide details and any applicable charges.",
          ans(r.storageRooms)
        ),
        ...questionBlock(
          "How would you describe the immediate surroundings of the hall?",
          ans(r.immediateSurroundings)
        ),
        ...questionBlock(
          "Is there a designated emergency assembly point? If not, what evacuation arrangements are proposed?",
          ans(r.emergencyAssembly)
        ),
        ...questionBlock(
          "What fire, first-aid and other safety equipment is available? Note its condition and accessibility.",
          ans(r.fireFirstAidSafety)
        ),
        ...questionBlock(
          "How will cleaning and housekeeping be managed before, during and after the event? Who is responsible?",
          ans(r.cleaningHousekeeping)
        ),

        sectionHeading(`RENTAL AND COST SUMMARY OF ${label.toUpperCase()}`),
        ...questionBlock(
          "What is the quoted net venue rental for the three event days, excluding setup and dismantling periods? Record charges for those periods separately.",
          ans(r.quotedRentalInr)
        ),
        ...questionBlock(
          "What items, facilities and services are included in the quoted rental?",
          ans(r.includedInRental)
        ),
        ...questionBlock(
          "What items, facilities and services are excluded from the quoted rental?",
          ans(r.excludedFromRental)
        ),
        ...questionBlock(
          "Are taxes, service charges, deposits, security charges or other fees applicable? Please specify.",
          ans(r.taxesDepositsChargesInr)
        ),
        ...questionBlock(
          "What is the total estimated cost, including venue rent and all additional requirements? (₹)",
          totalEstimated
        )
      );
    });

    children.push(
      sectionHeading("SUBMISSION DETAILS"),
      ...questionBlock(
        "1. Name of the Person Submitting the Form:",
        general.submittedByName || general.contactPersonName || ""
      ),
      ...questionBlock("2. Contact Number:", general.submittedByContact || ""),
      ...questionBlock("3. Date of Submission:", general.submissionDate || "")
    );

    const doc = new Document({
      sections: [
        {
          properties: {
            page: { margin: { top: 850, bottom: 850, left: 950, right: 950 } },
          },
          footers: {
            default: new Footer({
              children: [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  children: [
                    new TextRun({
                      text: "CHECKLIST FOR CONTRACT NEGOTIATOR   •   Page ",
                      italics: true,
                      size: 18,
                      color: SLATE,
                      font: "Calibri",
                    }),
                    new TextRun({
                      children: [PageNumber.CURRENT],
                      italics: true,
                      size: 18,
                      color: SLATE,
                      font: "Calibri",
                    }),
                  ],
                }),
              ],
            }),
          },
          children,
        },
      ],
    });

    const buffer = await Packer.toBuffer(doc);
    const filename = `${safeFileName(survey.title)}_Questionnaire.docx`;

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("[venue-questionnaire-docx] error:", err);
    return NextResponse.json(
      { ok: false, error: { code: "INTERNAL_ERROR", message: "Failed to generate Word file" } },
      { status: 500 }
    );
  }
}
