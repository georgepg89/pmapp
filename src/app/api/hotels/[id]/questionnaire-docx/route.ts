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

const NAVY = "1E3A5F";
const TEAL = "2B5B6C";
const SLATE = "475569";
const BORDER_GRAY = "CBD5E1";
const BOX_BG = "F8FAFC";

function answerText(entry: HotelAnswerEntry | undefined): string {
  if (!entry) return "";
  const val = entry.value !== undefined && entry.value !== null ? String(entry.value).trim() : "";
  const comment = entry.comment ? entry.comment.trim() : "";
  if (val && comment && val !== comment) return `${val}\n${comment}`;
  return val || comment || "";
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
  // Include extra detail if value has descriptive suffix like "Yes — Buffet Breakfast Included"
  const extraFromVal = raw.includes("—") ? raw.split("—").slice(1).join("—").trim() : "";
  const detailsParts: string[] = [];
  if (extraFromVal && !comment.toLowerCase().includes(extraFromVal.toLowerCase())) {
    detailsParts.push(extraFromVal);
  }
  if (comment) detailsParts.push(comment);
  return { choice, details: detailsParts.join(" — ") };
}

function sectionHeading(title: string): Paragraph {
  return new Paragraph({
    spacing: { before: 280, after: 120 },
    border: {
      bottom: { style: BorderStyle.SINGLE, size: 6, color: TEAL },
    },
    children: [
      new TextRun({
        text: title,
        bold: true,
        size: 24,
        color: TEAL,
        font: "Calibri",
      }),
    ],
  });
}

function questionBlock(label: string, answer: string, checkboxLine?: string): (Paragraph | Table)[] {
  const nodes: (Paragraph | Table)[] = [
    new Paragraph({
      spacing: { before: 160, after: checkboxLine ? 60 : 80 },
      children: [
        new TextRun({
          text: label,
          bold: true,
          size: 21,
          color: "0F172A",
          font: "Calibri",
        }),
      ],
    }),
  ];

  if (checkboxLine) {
    nodes.push(
      new Paragraph({
        spacing: { before: 0, after: 80 },
        children: [
          new TextRun({
            text: checkboxLine,
            size: 21,
            color: "1E293B",
            font: "Calibri",
          }),
        ],
      })
    );
  }

  const lines = (answer || "—").split(/\r?\n/);
  const cellParagraphs = lines.map(
    (line) =>
      new Paragraph({
        spacing: { before: 40, after: 40 },
        children: [
          new TextRun({
            text: line || " ",
            size: 21,
            color: answer ? "0F172A" : "94A3B8",
            font: "Calibri",
          }),
        ],
      })
  );

  nodes.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 100, type: WidthType.PERCENTAGE },
              shading: { fill: BOX_BG, type: ShadingType.CLEAR },
              margins: { top: 100, bottom: 100, left: 140, right: 140 },
              borders: {
                top: { style: BorderStyle.SINGLE, size: 4, color: BORDER_GRAY },
                bottom: { style: BorderStyle.SINGLE, size: 4, color: BORDER_GRAY },
                left: { style: BorderStyle.SINGLE, size: 4, color: BORDER_GRAY },
                right: { style: BorderStyle.SINGLE, size: 4, color: BORDER_GRAY },
              },
              children: cellParagraphs,
            }),
          ],
        }),
      ],
    })
  );

  return nodes;
}

function yesNoLine(choice: "Yes" | "No" | ""): string {
  const yesBox = choice === "Yes" ? "☑" : "☐";
  const noBox = choice === "No" ? "☑" : "☐";
  return `${yesBox} Yes     ${noBox} No`;
}

function hotelTypeLine(category: string): string {
  const std = category === "BUDGET" ? "☑" : "☐";
  const s3 = category === "THREE_STAR" ? "☑" : "☐";
  const s4 = category === "FOUR_STAR" ? "☑" : "☐";
  const s5 = category === "FIVE_STAR" ? "☑" : "☐";
  return `${std} Standard     ${s3} 3-star     ${s4} 4-star     ${s5} 5-star`;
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

    const restaurant = parseYesNo(r.restaurantAvailable);
    const breakfast = parseYesNo(r.breakfastIncluded);
    const busParking = parseYesNo(r.busParkingAvailable);
    const meetingRooms = parseYesNo(r.meetingRoomsLobby);
    const welcomeDesk = parseYesNo(r.welcomeDeskLobby);
    const swimmingPool = parseYesNo(r.swimmingPoolAvailable);

    const additionalComments =
      answerText(r.hotelQuestionnaireComments) || (hotel.notes ?? "").trim();

    const children: (Paragraph | Table)[] = [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 0, after: 80 },
        children: [
          new TextRun({
            text: "JW Event Room Block Questionnaire for Hotel",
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
            text: [
              linkedVenueTitles.length > 0
                ? `Proposed Venue(s): ${linkedVenueTitles.join(", ")}`
                : null,
              `Generated: ${formatDateTimeIST(new Date())}`,
            ]
              .filter(Boolean)
              .join("   •   "),
            size: 18,
            color: SLATE,
            font: "Calibri",
          }),
        ],
      }),

      // SECTION 1: HOTEL DETAILS
      sectionHeading("HOTEL DETAILS"),
      ...questionBlock("Name of the hotel", hotel.name),
      ...questionBlock("Address / location", hotel.address),
      ...questionBlock(
        "Hotel type",
        hotel.category === "BUDGET"
          ? "Standard"
          : hotel.category === "THREE_STAR"
            ? "3-star"
            : hotel.category === "FOUR_STAR"
              ? "4-star"
              : hotel.category === "FIVE_STAR"
                ? "5-star"
                : hotel.category.replace(/_/g, " "),
        hotelTypeLine(hotel.category)
      ),
      ...(contactText ? questionBlock("Contact person / details", contactText) : []),

      // SECTION 2: CHECK-IN, CHECK-OUT AND ROOM INVENTORY
      sectionHeading("CHECK-IN, CHECK-OUT AND ROOM INVENTORY"),
      ...questionBlock("What is the check-in time? Is it flexible?", answerText(r.checkInTime)),
      ...questionBlock("What is the check-out time? Is it flexible?", answerText(r.checkOutTime)),
      ...questionBlock(
        "How many rooms are available in total?",
        answerText(r.totalRoomsAvailable) || (hotel.totalRooms > 0 ? String(hotel.totalRooms) : "")
      ),
      ...questionBlock(
        "How many double rooms are available? Include room size.",
        answerText(r.doubleRoomsAvailable)
      ),
      ...questionBlock(
        "How many double rooms can be blocked for us?",
        answerText(r.doubleRoomsBlockable)
      ),
      ...questionBlock(
        "How many family rooms are available? Include room size.",
        answerText(r.familyRoomsAvailable)
      ),
      ...questionBlock(
        "How many family rooms can be blocked for us?",
        answerText(r.familyRoomsBlockable)
      ),
      ...questionBlock(
        "How many suites are available? Include suite size.",
        answerText(r.suitesAvailable)
      ),
      ...questionBlock("How many suites can be blocked for us?", answerText(r.suitesBlockable)),

      // SECTION 3: DINING AND HOTEL FACILITIES
      sectionHeading("DINING AND HOTEL FACILITIES"),
      ...questionBlock(
        "Is a regular restaurant available in the hotel?",
        restaurant.details || restaurant.choice,
        yesNoLine(restaurant.choice)
      ),
      ...questionBlock(
        "Is complimentary breakfast included? If yes, specify the type.",
        breakfast.details || breakfast.choice,
        yesNoLine(breakfast.choice)
      ),
      ...questionBlock(
        "Is there sufficient space for bus parking outside the hotel?",
        busParking.details || busParking.choice,
        yesNoLine(busParking.choice)
      ),
      ...questionBlock(
        "Will designated meeting rooms be available for our operations near/in the lobby?",
        meetingRooms.details || meetingRooms.choice,
        yesNoLine(meetingRooms.choice)
      ),
      ...questionBlock(
        "Will space be available for a welcome desk in the lobby?",
        welcomeDesk.details || welcomeDesk.choice,
        yesNoLine(welcomeDesk.choice)
      ),
      ...questionBlock(
        "Is a swimming pool available?",
        swimmingPool.details || swimmingPool.choice,
        yesNoLine(swimmingPool.choice)
      ),
      ...questionBlock("Any additional comments you wish to add?", additionalComments),
    ];

    const doc = new Document({
      sections: [
        {
          properties: {
            page: {
              margin: { top: 900, bottom: 900, left: 1000, right: 1000 },
            },
          },
          footers: {
            default: new Footer({
              children: [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  children: [
                    new TextRun({
                      text: "CHECKLIST FOR RN   •   Page ",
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
