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
import type {
  HotelAnswerEntry,
  HotelChecklistResponsesMap,
} from "@/modules/hotels/hotel-checklist-spec";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NAVY = "0A2E36";
const TEAL = "176C76";
const SLATE = "475569";
const BORDER_GRAY = "CBD5E1";
const LEFT_BG = "F8FAFC";

function answerText(entry: HotelAnswerEntry | undefined): string {
  if (!entry) return "";
  const val = entry.value !== undefined && entry.value !== null ? String(entry.value).trim() : "";
  const comment = entry.comment ? entry.comment.trim() : "";
  if (val && comment && val !== comment) return `${val} (${comment})`;
  return val || comment || "";
}

function rateAndGstText(
  priceEntry: HotelAnswerEntry | undefined,
  gstEntry: HotelAnswerEntry | undefined
): string {
  const offered =
    priceEntry?.secondaryValue !== undefined && priceEntry?.secondaryValue !== null
      ? String(priceEntry.secondaryValue).trim()
      : "";
  const online =
    priceEntry?.value !== undefined && priceEntry?.value !== null
      ? String(priceEntry.value).trim()
      : "";
  const rateVal = offered || online;
  const gstVal =
    gstEntry?.value !== undefined && gstEntry?.value !== null
      ? String(gstEntry.value).trim().replace(/%/g, "")
      : "";

  const ratePart = rateVal ? `Rate: ₹${rateVal}` : "Rate: ____________";
  const gstPart = gstVal ? `GST: ${gstVal}%` : "GST: ______ %";
  return `${ratePart}   |   ${gstPart}`;
}

function parseYesNo(entry: HotelAnswerEntry | undefined): {
  choice: "Yes" | "No" | "";
  details: string;
} {
  if (!entry) return { choice: "", details: "" };
  const raw = entry.value !== undefined && entry.value !== null ? String(entry.value).trim() : "";
  const lower = raw.toLowerCase();
  let choice: "Yes" | "No" | "" = "";
  if (lower.startsWith("yes")) choice = "Yes";
  else if (lower.startsWith("no")) choice = "No";

  const comment = entry.comment ? entry.comment.trim() : "";
  const extraFromVal = raw.includes("—") ? raw.split("—").slice(1).join("—").trim() : "";
  const detailsParts: string[] = [];
  if (extraFromVal && !comment.toLowerCase().includes(extraFromVal.toLowerCase())) {
    detailsParts.push(extraFromVal);
  }
  if (comment) detailsParts.push(comment);
  return { choice, details: detailsParts.join(" — ") };
}

function yesNoLine(choice: "Yes" | "No" | ""): string {
  const yesBox = choice === "Yes" ? "☑" : "☐";
  const noBox = choice === "No" ? "☑" : "☐";
  return `${yesBox} Yes     ${noBox} No`;
}

function sectionHeading(title: string, highlightPrefix?: string, titleSuffix?: string): Paragraph {
  const runs: TextRun[] = [
    new TextRun({ text: title, bold: true, size: 23, color: NAVY, font: "Calibri" }),
  ];
  if (highlightPrefix) {
    runs.push(
      new TextRun({
        text: highlightPrefix,
        bold: true,
        size: 23,
        color: NAVY,
        font: "Calibri",
        highlight: "yellow",
      })
    );
  }
  if (titleSuffix) {
    runs.push(
      new TextRun({ text: titleSuffix, bold: true, size: 23, color: NAVY, font: "Calibri" })
    );
  }
  return new Paragraph({
    spacing: { before: 260, after: 100 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: NAVY } },
    keepNext: true,
    children: runs,
  });
}

const CELL_BORDERS = {
  top: { style: BorderStyle.SINGLE, size: 4, color: BORDER_GRAY },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: BORDER_GRAY },
  left: { style: BorderStyle.SINGLE, size: 4, color: BORDER_GRAY },
  right: { style: BorderStyle.SINGLE, size: 4, color: BORDER_GRAY },
};

function qaTableRow(
  question: string,
  answer: string,
  opts: { questionSubline?: string; boldAnswer?: boolean; checkboxLine?: string } = {}
): TableRow {
  const leftParas: Paragraph[] = [
    new Paragraph({
      spacing: { before: 20, after: opts.questionSubline ? 40 : 20 },
      children: [new TextRun({ text: question, size: 19, color: "0F172A", font: "Calibri" })],
    }),
  ];
  if (opts.questionSubline) {
    leftParas.push(
      new Paragraph({
        spacing: { before: 0, after: 20 },
        children: [
          new TextRun({ text: opts.questionSubline, size: 18, color: "1E293B", font: "Calibri" }),
        ],
      })
    );
  }

  const rightParas: Paragraph[] = [];
  if (opts.checkboxLine) {
    rightParas.push(
      new Paragraph({
        spacing: { before: 20, after: answer ? 40 : 20 },
        children: [
          new TextRun({ text: opts.checkboxLine, size: 19, color: "1E293B", font: "Calibri" }),
        ],
      })
    );
  }
  if (answer || !opts.checkboxLine) {
    const lines = (answer || "—").split(/\r?\n/);
    for (const line of lines) {
      rightParas.push(
        new Paragraph({
          spacing: { before: 20, after: 20 },
          children: [
            new TextRun({
              text: line || " ",
              bold: opts.boldAnswer,
              size: 19,
              color: answer ? "0F172A" : "94A3B8",
              font: "Calibri",
            }),
          ],
        })
      );
    }
  }

  return new TableRow({
    children: [
      new TableCell({
        width: { size: 52, type: WidthType.PERCENTAGE },
        shading: { fill: LEFT_BG, type: ShadingType.CLEAR },
        margins: { top: 80, bottom: 80, left: 110, right: 110 },
        borders: CELL_BORDERS,
        children: leftParas,
      }),
      new TableCell({
        width: { size: 48, type: WidthType.PERCENTAGE },
        margins: { top: 80, bottom: 80, left: 110, right: 110 },
        borders: CELL_BORDERS,
        children: rightParas,
      }),
    ],
  });
}

function safeFileName(name: string): string {
  return (
    name
      .replace(/[^a-zA-Z0-9\s_-]/g, "")
      .trim()
      .replace(/\s+/g, "_")
      .slice(0, 60) || "Hotel"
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
    const hotel = await prisma.hotel.findFirst({
      where: { id, deletedAt: null },
      include: {
        survey: { select: { referenceNo: true, title: true } },
        venueLinks: {
          include: { survey: { select: { referenceNo: true, title: true } } },
        },
      },
    });

    if (!hotel) {
      return NextResponse.json(
        { ok: false, error: { code: "NOT_FOUND", message: "Hotel not found" } },
        { status: 404 }
      );
    }

    const r = (hotel.inspectionResponses as HotelChecklistResponsesMap | null) ?? {};

    const linkedVenueTitles = Array.from(
      new Set([
        ...hotel.venueLinks.map((l) => `${l.survey.referenceNo} — ${l.survey.title}`),
        ...(hotel.survey ? [`${hotel.survey.referenceNo} — ${hotel.survey.title}`] : []),
      ])
    );

    const contactParts = [hotel.contactPerson, hotel.contactPhone, hotel.contactEmail].filter(
      Boolean
    );
    const contactText =
      contactParts.length > 0 ? contactParts.join("  |  ") : answerText(r.contactPersonName);

    const categoryLabel =
      hotel.category === "BUDGET"
        ? "Standard"
        : hotel.category === "THREE_STAR"
          ? "3-star"
          : hotel.category === "FOUR_STAR"
            ? "4-star"
            : hotel.category === "FIVE_STAR"
              ? "5-star"
              : hotel.category.replace(/_/g, " ");

    const restaurant = parseYesNo(r.restaurantAvailable);
    const breakfast = parseYesNo(r.breakfastIncluded);
    const busParking = parseYesNo(r.busParkingAvailable);
    const meetingRooms = parseYesNo(r.meetingRoomsLobby);
    const welcomeDesk = parseYesNo(r.welcomeDeskLobby);
    const swimmingPool = parseYesNo(r.swimmingPoolAvailable);

    const flatBlock = parseYesNo(r.flatRoomBlock7Nights);
    const compRatio = parseYesNo(r.complimentaryRatio1to20);
    const comm10 = parseYesNo(r.commission10PercentOffer);
    const plannerPts = parseYesNo(r.meetingPlannerPoints);
    const advBooking = parseYesNo(r.advanceOnlineBooking8to12Months);

    const checkInVal = answerText(r.checkInTime);
    const checkInFlex =
      answerText(r.checkInFlexible) ||
      (checkInVal.toLowerCase().includes("flexible")
        ? "Yes"
        : checkInVal.toLowerCase().includes("strict")
          ? "No"
          : "");
    const checkOutVal = answerText(r.checkOutTime);
    const checkOutFlex =
      answerText(r.checkOutFlexible) ||
      (checkOutVal.toLowerCase().includes("flexible")
        ? "Yes"
        : checkOutVal.toLowerCase().includes("strict")
          ? "No"
          : "");

    const dateOpt1 = answerText(r.dateWindowOption1);
    const dateOpt2 = answerText(r.dateWindowOption2);
    const dateOpt3 = answerText(r.dateWindowOption3);
    const dateOpt4 = answerText(r.dateWindowOption4);

    const additionalComments =
      answerText(r.hotelQuestionnaireComments) || (hotel.notes ?? "").trim();

    const submittedByName =
      answerText(r.questionnaireSubmittedByName) || hotel.contactPerson || "";
    const submittedByContact =
      answerText(r.questionnaireSubmittedByContact) || hotel.contactPhone || "";
    const submissionDate = answerText(r.questionnaireSubmissionDate);

    const children: (Paragraph | Table)[] = [
      new Paragraph({
        alignment: AlignmentType.LEFT,
        spacing: { before: 0, after: 60 },
        children: [
          new TextRun({
            text: "Hotel RFP & Room Block Questionnaire Template",
            bold: true,
            size: 30,
            color: "0F172A",
            font: "Calibri",
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.LEFT,
        spacing: { before: 0, after: 140 },
        children: [
          new TextRun({
            text: [
              linkedVenueTitles.length > 0
                ? `Proposed Venue(s): ${linkedVenueTitles.join(", ")}`
                : null,
              `Generated: ${formatDateTimeIST(new Date())}`,
            ]
              .filter(Boolean)
              .join("   •   "),
            size: 17,
            color: SLATE,
            font: "Calibri",
          }),
        ],
      }),

      // 1. Hotel Details
      sectionHeading("1. Hotel Details"),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          qaTableRow("Name of the hotel", hotel.name, { boldAnswer: true }),
          qaTableRow("Address / location", hotel.address, { boldAnswer: true }),
          qaTableRow("Hotel type", categoryLabel, {
            boldAnswer: true,
          }),
          ...(contactText ? [qaTableRow("Contact person / details", contactText)] : []),
        ],
      }),

      // 2. Check-In, Check-Out and Room Inventory (7-Night Min. / Flat Room Block)
      sectionHeading("2. Check-In, Check-Out and Room Inventory (7-Night Min. / Flat Room Block)"),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          qaTableRow(
            "What is the check-in time? Is it flexible?",
            `Check-in time: ${checkInVal || "______________"}\nFlexible?: ${checkInFlex || "Select Yes / No"}`
          ),
          qaTableRow(
            "What is the check-out time? Is it flexible?",
            `Check-out time: ${checkOutVal || "______________"}\nFlexible?: ${checkOutFlex || "Select Yes / No"}`
          ),
          qaTableRow(
            "How many rooms are available in total?",
            answerText(r.totalRoomsAvailable) || (hotel.totalRooms > 0 ? String(hotel.totalRooms) : "")
          ),
          qaTableRow(
            "How many single rooms are available? Include room size.",
            answerText(r.singleRoomsAvailable)
          ),
          qaTableRow(
            "How many single rooms can be blocked for us (flat room block)?",
            answerText(r.singleRoomsBlockable)
          ),
          qaTableRow(
            "Single occupancy room rate / charges per night & applicable GST %",
            rateAndGstText(r.singleRoomPricesInr, r.singleRoomGstPercent)
          ),
          qaTableRow(
            "How many double rooms are available? Include room size.",
            answerText(r.doubleRoomsAvailable)
          ),
          qaTableRow(
            "How many double rooms can be blocked for us (flat room block)?",
            answerText(r.doubleRoomsBlockable)
          ),
          qaTableRow(
            "Double room rate / charges per night & applicable GST %",
            rateAndGstText(r.doubleRoomPricesInr, r.doubleRoomGstPercent)
          ),
          qaTableRow(
            "How many family rooms are available? Include room size.",
            answerText(r.familyRoomsAvailable)
          ),
          qaTableRow(
            "How many family rooms can be blocked for us (flat room block)?",
            answerText(r.familyRoomsBlockable)
          ),
          qaTableRow(
            "Family room rate / charges per night & applicable GST %",
            rateAndGstText(r.familyRoomPricesInr, r.familyRoomGstPercent)
          ),
          qaTableRow(
            "How many suites are available? Include suite size.",
            answerText(r.suitesAvailable)
          ),
          qaTableRow(
            "How many suites can be blocked for us (flat room block)?",
            answerText(r.suitesBlockable)
          ),
          qaTableRow(
            "Suite rate / charges per night & applicable GST %",
            rateAndGstText(r.suitePricesInr, r.suiteGstPercent)
          ),
        ],
      }),

      // 3. Dining and Hotel Facilities
      sectionHeading("3. Dining and Hotel Facilities"),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          qaTableRow("Is a regular restaurant available in the hotel?", restaurant.details, {
            checkboxLine: yesNoLine(restaurant.choice),
          }),
          qaTableRow(
            "Is complimentary daily breakfast included for every delegate? If yes, specify the type.",
            `Breakfast type (if Yes): ${breakfast.details || "____________________"}`,
            { checkboxLine: yesNoLine(breakfast.choice) }
          ),
          qaTableRow(
            "Is there sufficient space for a bus staging/parking area outside the hotel and/or public transit access?",
            busParking.details,
            { checkboxLine: yesNoLine(busParking.choice) }
          ),
          qaTableRow(
            "Will a designated meeting room be available to organize volunteers and delegate groups near/in the lobby?",
            meetingRooms.details,
            { checkboxLine: yesNoLine(meetingRooms.choice) }
          ),
          qaTableRow(
            "Will space be available for a welcome desk in the lobby to greet and assist delegates?",
            welcomeDesk.details,
            { checkboxLine: yesNoLine(welcomeDesk.choice) }
          ),
          qaTableRow("Is a swimming pool available?", swimmingPool.details, {
            checkboxLine: yesNoLine(swimmingPool.choice),
          }),
        ],
      }),

      // 4. Commercial & Room Block Terms (Fact Sheet Alignment)
      sectionHeading("4. Commercial & Room Block Terms (Fact Sheet Alignment)"),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          qaTableRow(
            "Can you provide a flat room block for a 7-night minimum (up to 10+ nights) at competitive commissioned rates?",
            flatBlock.details,
            { checkboxLine: yesNoLine(flatBlock.choice) }
          ),
          qaTableRow(
            "Can you provide 1 complimentary room night per 20 room nights booked (1:20 ratio or better)?",
            compRatio.details,
            { checkboxLine: yesNoLine(compRatio.choice) }
          ),
          qaTableRow(
            "Can you offer a 10% commission (or better) on all delegate room revenue booked in the block?",
            comm10.details,
            { checkboxLine: yesNoLine(comm10.choice) }
          ),
          qaTableRow(
            "Are meeting planner points awarded on the room block per your hotel's planner policy?",
            plannerPts.details,
            { checkboxLine: yesNoLine(plannerPts.choice) }
          ),
          qaTableRow(
            "Can reservations be booked 8–12 months in advance via an online booking link/code with a 1-night deposit guarantee?",
            advBooking.details,
            { checkboxLine: yesNoLine(advBooking.choice) }
          ),
        ],
      }),

      // Date Window Preference Ranking
      new Paragraph({
        spacing: { before: 220, after: 80 },
        keepNext: true,
        children: [
          new TextRun({
            text: "Date Window Preference Ranking (Select from Pick List — Option 1 = Highest Inventory / Lowest Price):",
            bold: true,
            size: 20,
            color: NAVY,
            font: "Calibri",
          }),
        ],
      }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: 52, type: WidthType.PERCENTAGE },
                shading: { fill: NAVY, type: ShadingType.CLEAR },
                margins: { top: 85, bottom: 85, left: 110, right: 110 },
                borders: CELL_BORDERS,
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: "Preference Rank (Highest Inventory / Lowest Price)",
                        bold: true,
                        size: 19,
                        color: "FFFFFF",
                        font: "Calibri",
                      }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 48, type: WidthType.PERCENTAGE },
                shading: { fill: NAVY, type: ShadingType.CLEAR },
                margins: { top: 85, bottom: 85, left: 110, right: 110 },
                borders: CELL_BORDERS,
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: "Selected Date Window (Pick List)",
                        bold: true,
                        size: 19,
                        color: "FFFFFF",
                        font: "Calibri",
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
          qaTableRow(
            "Option 1 (1st Choice — Highest Inventory / Lowest Price)",
            dateOpt1,
            { boldAnswer: Boolean(dateOpt1) }
          ),
          qaTableRow("Option 2 (2nd Choice)", dateOpt2, {
            boldAnswer: Boolean(dateOpt2),
          }),
          qaTableRow("Option 3 (3rd Choice)", dateOpt3, {
            boldAnswer: Boolean(dateOpt3),
          }),
          qaTableRow("Option 4 (4th Choice)", dateOpt4, {
            boldAnswer: Boolean(dateOpt4),
          }),
        ],
      }),

      new Paragraph({ spacing: { before: 160, after: 0 } }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          qaTableRow(
            "Any additional comments, group rates, or incentives you wish to add?",
            additionalComments
          ),
        ],
      }),

      // 5. Submission Details
      sectionHeading("5. Submission Details"),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          qaTableRow("1. Name of the Person Submitting the Form:", submittedByName, {
            boldAnswer: Boolean(submittedByName),
          }),
          qaTableRow("2. Contact Number:", submittedByContact),
          qaTableRow("3. Date of Submission:", submissionDate),
        ],
      }),
    ];

    const doc = new Document({
      sections: [
        {
          properties: {
            page: {
              margin: { top: 750, bottom: 750, left: 820, right: 820 },
            },
          },
          footers: {
            default: new Footer({
              children: [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  border: { top: { style: BorderStyle.SINGLE, size: 4, color: TEAL } },
                  spacing: { before: 60 },
                  children: [
                    new TextRun({
                      text: "JW Event Room Block Questionnaire for Hotel   •   Page ",
                      italics: true,
                      size: 17,
                      color: SLATE,
                      font: "Calibri",
                    }),
                    new TextRun({
                      children: [PageNumber.CURRENT],
                      italics: true,
                      size: 17,
                      color: NAVY,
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
    const filename = `${safeFileName(hotel.name)}_Questionnaire.docx`;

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
    console.error("[hotel-questionnaire-docx] error:", err);
    return NextResponse.json(
      { ok: false, error: { code: "INTERNAL_ERROR", message: "Failed to generate Word file" } },
      { status: 500 }
    );
  }
}
