import React from "react";
import ExcelJS from "exceljs";
import {
  Document as PdfDocument,
  Page as PdfPage,
  renderToBuffer,
  StyleSheet,
  Text as PdfText,
  View as PdfView,
} from "@react-pdf/renderer";
import {
  AlignmentType,
  BorderStyle,
  Document as DocxDocument,
  Footer,
  Header,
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
import type { WeeklyReportPayload } from "@/modules/reports/service";

const THEME = {
  darkTeal: "#0A2E36",
  darkTealHex: "0A2E36",
  accentTeal: "#176C76",
  accentTealHex: "176C76",
  lightTealBg: "#EFF6F7",
  lightTealBgHex: "EFF6F7",
  zebraBg: "#F8FAFC",
  zebraBgHex: "F8FAFC",
  border: "#CBD5E1",
  borderHex: "CBD5E1",
  textDark: "#0F172A",
  textDarkHex: "0F172A",
  textMuted: "#475569",
  textMutedHex: "475569",
  warnBg: "#FFF7ED",
  warnBgHex: "FFF7ED",
  warnBorder: "#C2410C",
  warnBorderHex: "C2410C",
  whiteHex: "FFFFFF",
} as const;

function pdfSafe(raw: string | number | null | undefined): string {
  if (raw === null || raw === undefined) return "-";
  const str = String(raw)
    .replace(/₹/g, "Rs. ")
    .replace(/[—–]/g, "-")
    .replace(/→/g, "->")
    .replace(/•/g, "|")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[^\x20-\x7E\xA0-\xFF\r\n]/g, "");
  return str.trim() || "-";
}

function fmtInrPdf(n: number): string {
  return `Rs. ${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(Math.round(n || 0))}`;
}

function fmtInrDocx(n: number): string {
  return `₹${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(Math.round(n || 0))}`;
}

// ============================================================================
// 1. EXECUTIVE PDF EXPORT (@react-pdf/renderer)
// ============================================================================

const pdfStyles = StyleSheet.create({
  page: {
    paddingTop: 28,
    paddingBottom: 44,
    paddingHorizontal: 28,
    fontSize: 8.5,
    fontFamily: "Helvetica",
    color: THEME.textDark,
  },
  heroBanner: {
    backgroundColor: THEME.darkTeal,
    borderRadius: 6,
    padding: 15,
    marginBottom: 12,
    borderBottomWidth: 3,
    borderBottomColor: THEME.accentTeal,
  },
  heroEyebrow: {
    fontSize: 7.5,
    fontWeight: 700,
    color: "#99D6DC",
    letterSpacing: 0.7,
    marginBottom: 3,
  },
  heroTitle: {
    fontSize: 16,
    fontWeight: 700,
    color: "#FFFFFF",
    marginBottom: 4,
  },
  heroMeta: {
    fontSize: 7.8,
    color: "#CBD5E1",
  },
  kpiRow: {
    flexDirection: "row",
    gap: 7,
    marginBottom: 12,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: THEME.lightTealBg,
    borderWidth: 0.75,
    borderColor: THEME.border,
    borderTopWidth: 2.5,
    borderTopColor: THEME.accentTeal,
    borderRadius: 4,
    padding: 7,
  },
  kpiLabel: {
    fontSize: 6.8,
    fontWeight: 700,
    color: THEME.accentTeal,
    textTransform: "uppercase",
    marginBottom: 2,
  },
  kpiValue: {
    fontSize: 12,
    fontWeight: 700,
    color: THEME.darkTeal,
    marginBottom: 2,
  },
  kpiSub: {
    fontSize: 7,
    color: THEME.textMuted,
  },
  sectionHeadingWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1.5,
    borderBottomColor: THEME.accentTeal,
    paddingBottom: 3,
    marginTop: 12,
    marginBottom: 6,
  },
  sectionBadge: {
    backgroundColor: THEME.accentTeal,
    color: "#FFFFFF",
    fontSize: 7.5,
    fontWeight: 700,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 3,
    marginRight: 6,
  },
  sectionTitle: {
    fontSize: 10,
    fontWeight: 700,
    color: THEME.darkTeal,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: THEME.darkTeal,
    color: "#FFFFFF",
    paddingVertical: 5,
    paddingHorizontal: 6,
    fontWeight: 700,
    fontSize: 7.8,
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 0.5,
    borderBottomColor: THEME.border,
    paddingVertical: 4.5,
    paddingHorizontal: 6,
    fontSize: 7.8,
  },
  tableRowZebra: {
    backgroundColor: THEME.zebraBg,
  },
  warnBox: {
    backgroundColor: THEME.warnBg,
    borderLeftWidth: 3,
    borderLeftColor: THEME.warnBorder,
    borderRadius: 3,
    padding: 8,
  },
  bullet: {
    marginBottom: 3,
    fontSize: 8.2,
    lineHeight: 1.35,
  },
  muted: {
    fontSize: 8,
    color: THEME.textMuted,
  },
  footer: {
    position: "absolute",
    bottom: 14,
    left: 28,
    right: 28,
    borderTopWidth: 0.75,
    borderTopColor: THEME.accentTeal,
    paddingTop: 5,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 7.3,
    color: THEME.textMuted,
  },
});

function PdfSectionHeading(badge: string, title: string) {
  return React.createElement(
    PdfView,
    { style: pdfStyles.sectionHeadingWrap, minPresenceAhead: 55 },
    React.createElement(PdfText, { style: pdfStyles.sectionBadge }, badge),
    React.createElement(PdfText, { style: pdfStyles.sectionTitle }, pdfSafe(title))
  );
}

export async function renderWeeklyReportPdf(
  report: WeeklyReportPayload
): Promise<Buffer> {
  const venueCosts = report.venueChecklistCosts ?? [];
  const hotelSummary = report.hotelSummary;

  const doc = React.createElement(
    PdfDocument,
    { title: `${report.referenceNo} - ${report.title}` },
    React.createElement(
      PdfPage,
      { size: "A4", style: pdfStyles.page },

      // Hero Banner
      React.createElement(
        PdfView,
        { style: pdfStyles.heroBanner },
        React.createElement(
          PdfText,
          { style: pdfStyles.heroEyebrow },
          pdfSafe(`${report.companyName.toUpperCase()} | EXECUTIVE WEEKLY MANAGEMENT REPORT | ${report.referenceNo}`)
        ),
        React.createElement(PdfText, { style: pdfStyles.heroTitle }, pdfSafe(report.title)),
        React.createElement(
          PdfText,
          { style: pdfStyles.heroMeta },
          pdfSafe(
            `Reporting Period: ${report.periodStart} to ${report.periodEnd} | Prepared by: ${report.preparedBy} | Classification: ${report.maxConfidentiality}`
          )
        )
      ),

      // 4-Card Executive KPI Strip
      React.createElement(
        PdfView,
        { style: pdfStyles.kpiRow },
        React.createElement(
          PdfView,
          { style: pdfStyles.kpiCard },
          React.createElement(PdfText, { style: pdfStyles.kpiLabel }, "Active Venues"),
          React.createElement(
            PdfText,
            { style: pdfStyles.kpiValue },
            String(report.executiveSummary.totalActiveSurveys)
          ),
          React.createElement(
            PdfText,
            { style: pdfStyles.kpiSub },
            `New: ${report.executiveSummary.newSurveysInPeriod} | Done: ${report.executiveSummary.completedSurveysInPeriod}`
          )
        ),
        React.createElement(
          PdfView,
          { style: pdfStyles.kpiCard },
          React.createElement(PdfText, { style: pdfStyles.kpiLabel }, "Task Progress"),
          React.createElement(
            PdfText,
            { style: pdfStyles.kpiValue },
            `${report.executiveSummary.overallProgressPercent}%`
          ),
          React.createElement(
            PdfText,
            { style: pdfStyles.kpiSub },
            `${report.taskSummary.completedTasks}/${report.taskSummary.totalTasks} Completed`
          )
        ),
        React.createElement(
          PdfView,
          { style: pdfStyles.kpiCard },
          React.createElement(PdfText, { style: pdfStyles.kpiLabel }, "Pending / Overdue"),
          React.createElement(
            PdfText,
            { style: pdfStyles.kpiValue },
            `${report.taskSummary.pendingTasks} / ${report.taskSummary.overdueTasks}`
          ),
          React.createElement(
            PdfText,
            { style: pdfStyles.kpiSub },
            `Awaiting Eval: ${report.executiveSummary.awaitingEvaluation}`
          )
        ),
        React.createElement(
          PdfView,
          { style: pdfStyles.kpiCard },
          React.createElement(
            PdfText,
            { style: pdfStyles.kpiLabel },
            hotelSummary ? "Nearby Hotels" : "Cost Approvals"
          ),
          React.createElement(
            PdfText,
            { style: pdfStyles.kpiValue },
            hotelSummary
              ? `${hotelSummary.activeHotels} Hotels`
              : `${report.costSummary.approvedCount} Appr.`
          ),
          React.createElement(
            PdfText,
            { style: pdfStyles.kpiSub },
            hotelSummary
              ? `${hotelSummary.totalBlockableRooms.toLocaleString("en-IN")} Blockable Rms`
              : `Pending: ${report.costSummary.pendingApprovalCount}`
          )
        )
      ),

      // A. Executive Summary
      PdfSectionHeading("A", "Executive Summary"),
      React.createElement(
        PdfText,
        { style: pdfStyles.bullet },
        pdfSafe(
          `Active Venues/Surveys: ${report.executiveSummary.totalActiveSurveys} | New in Period: ${report.executiveSummary.newSurveysInPeriod} | Completed in Period: ${report.executiveSummary.completedSurveysInPeriod} | Awaiting Evaluation: ${report.executiveSummary.awaitingEvaluation} | Overall Task Completion: ${report.executiveSummary.overallProgressPercent}%`
        )
      ),

      // B. Venue & Survey Evaluations
      PdfSectionHeading("B", `Venue & Survey Evaluations (${report.surveyEvaluations.length})`),
      ...(report.surveyEvaluations.length === 0
        ? [React.createElement(PdfText, { style: pdfStyles.muted }, "No venues in reporting scope.")]
        : [
            React.createElement(
              PdfView,
              { style: pdfStyles.tableHeader },
              React.createElement(PdfText, { style: { width: "16%", color: "#FFFFFF" } }, "Ref #"),
              React.createElement(PdfText, { style: { width: "28%", color: "#FFFFFF" } }, "Venue / Survey"),
              React.createElement(PdfText, { style: { width: "15%", color: "#FFFFFF" } }, "Status"),
              React.createElement(PdfText, { style: { width: "23%", color: "#FFFFFF" } }, "Evaluation"),
              React.createElement(PdfText, { style: { width: "18%", color: "#FFFFFF", textAlign: "right" } }, "Pros/Cons/Risks")
            ),
            ...report.surveyEvaluations.map((s, idx) =>
              React.createElement(
                PdfView,
                {
                  key: `s-${idx}`,
                  style: idx % 2 === 1 ? [pdfStyles.tableRow, pdfStyles.tableRowZebra] : pdfStyles.tableRow,
                  wrap: false,
                },
                React.createElement(PdfText, { style: { width: "16%", fontWeight: 700, color: THEME.darkTeal } }, pdfSafe(s.referenceNo)),
                React.createElement(PdfText, { style: { width: "28%", fontWeight: 700 } }, pdfSafe(s.title)),
                React.createElement(PdfText, { style: { width: "15%" } }, pdfSafe(s.status.replace(/_/g, " "))),
                React.createElement(PdfText, { style: { width: "23%" } }, pdfSafe(s.evaluation)),
                React.createElement(
                  PdfText,
                  { style: { width: "18%", textAlign: "right" } },
                  `${s.advantages.length} / ${s.disadvantages.length} / ${s.risks.length}`
                )
              )
            ),
          ]),

      // C. Task Summary
      PdfSectionHeading("C", "Task Execution Summary"),
      React.createElement(
        PdfView,
        { style: pdfStyles.tableHeader },
        React.createElement(PdfText, { style: { width: "25%", color: "#FFFFFF" } }, "Total Tasks"),
        React.createElement(PdfText, { style: { width: "25%", color: "#FFFFFF" } }, "Completed"),
        React.createElement(PdfText, { style: { width: "25%", color: "#FFFFFF" } }, "Pending"),
        React.createElement(PdfText, { style: { width: "25%", color: "#FFFFFF" } }, "Overdue")
      ),
      React.createElement(
        PdfView,
        { style: pdfStyles.tableRow },
        React.createElement(PdfText, { style: { width: "25%", fontWeight: 700 } }, String(report.taskSummary.totalTasks)),
        React.createElement(PdfText, { style: { width: "25%", fontWeight: 700, color: "#065F46" } }, String(report.taskSummary.completedTasks)),
        React.createElement(PdfText, { style: { width: "25%" } }, String(report.taskSummary.pendingTasks)),
        React.createElement(PdfText, { style: { width: "25%", fontWeight: 700, color: report.taskSummary.overdueTasks > 0 ? "#9F1239" : THEME.textDark } }, String(report.taskSummary.overdueTasks))
      ),

      // D. Cost Summary (Field Venue Inspection Estimates + Formal Cost Estimates)
      PdfSectionHeading("D", "Cost Summary"),
      ...(venueCosts.length > 0
        ? [
            React.createElement(
              PdfView,
              { style: pdfStyles.tableHeader },
              React.createElement(PdfText, { style: { width: "18%", color: "#FFFFFF" } }, "Venue Ref"),
              React.createElement(PdfText, { style: { width: "36%", color: "#FFFFFF" } }, "Venue Name"),
              React.createElement(PdfText, { style: { width: "14%", color: "#FFFFFF", textAlign: "right" } }, "Spaces"),
              React.createElement(PdfText, { style: { width: "14%", color: "#FFFFFF", textAlign: "right" } }, "Seating"),
              React.createElement(PdfText, { style: { width: "18%", color: "#FFFFFF", textAlign: "right" } }, "Est. Total (INR)")
            ),
            ...venueCosts.map((vc, idx) =>
              React.createElement(
                PdfView,
                {
                  key: `vc-${idx}`,
                  style: idx % 2 === 1 ? [pdfStyles.tableRow, pdfStyles.tableRowZebra] : pdfStyles.tableRow,
                  wrap: false,
                },
                React.createElement(PdfText, { style: { width: "18%", fontWeight: 700 } }, pdfSafe(vc.surveyRef)),
                React.createElement(PdfText, { style: { width: "36%" } }, pdfSafe(vc.venueTitle)),
                React.createElement(PdfText, { style: { width: "14%", textAlign: "right" } }, String(vc.selectedSubVenues)),
                React.createElement(PdfText, { style: { width: "14%", textAlign: "right" } }, vc.totalSeating.toLocaleString("en-IN")),
                React.createElement(PdfText, { style: { width: "18%", textAlign: "right", fontWeight: 700, color: THEME.darkTeal } }, fmtInrPdf(vc.grandTotalInr))
              )
            ),
            React.createElement(PdfView, { style: { height: 5 } }),
          ]
        : []),
      ...(report.costSummary.bySurvey.length > 0
        ? [
            React.createElement(
              PdfView,
              { style: pdfStyles.tableHeader },
              React.createElement(PdfText, { style: { width: "18%", color: "#FFFFFF" } }, "Survey Ref"),
              React.createElement(PdfText, { style: { width: "40%", color: "#FFFFFF" } }, "Cost Estimate Title"),
              React.createElement(PdfText, { style: { width: "18%", color: "#FFFFFF" } }, "Status"),
              React.createElement(PdfText, { style: { width: "24%", color: "#FFFFFF", textAlign: "right" } }, "Grand Total")
            ),
            ...report.costSummary.bySurvey.map((c, idx) =>
              React.createElement(
                PdfView,
                {
                  key: `c-${idx}`,
                  style: idx % 2 === 1 ? [pdfStyles.tableRow, pdfStyles.tableRowZebra] : pdfStyles.tableRow,
                  wrap: false,
                },
                React.createElement(PdfText, { style: { width: "18%", fontWeight: 700 } }, pdfSafe(c.surveyRef)),
                React.createElement(PdfText, { style: { width: "40%" } }, pdfSafe(c.estimateTitle)),
                React.createElement(PdfText, { style: { width: "18%" } }, pdfSafe(c.status)),
                React.createElement(PdfText, { style: { width: "24%", textAlign: "right", fontWeight: 700 } }, pdfSafe(`${c.currency} ${c.grandTotal}`))
              )
            ),
          ]
        : venueCosts.length === 0
          ? [React.createElement(PdfText, { style: pdfStyles.muted }, "No cost estimates recorded in scope.")]
          : []),

      // E. Negotiation Summary
      PdfSectionHeading("E", `Negotiation Summary (${report.negotiationSummary.length})`),
      ...(report.negotiationSummary.length === 0
        ? [React.createElement(PdfText, { style: pdfStyles.muted }, "No negotiation threads recorded in scope.")]
        : [
            React.createElement(
              PdfView,
              { style: pdfStyles.tableHeader },
              React.createElement(PdfText, { style: { width: "16%", color: "#FFFFFF" } }, "Ref #"),
              React.createElement(PdfText, { style: { width: "28%", color: "#FFFFFF" } }, "Thread"),
              React.createElement(PdfText, { style: { width: "18%", color: "#FFFFFF" } }, "Stage"),
              React.createElement(PdfText, { style: { width: "24%", color: "#FFFFFF" } }, "Next Action"),
              React.createElement(PdfText, { style: { width: "14%", color: "#FFFFFF", textAlign: "right" } }, "Follow-Up")
            ),
            ...report.negotiationSummary.map((n, idx) =>
              React.createElement(
                PdfView,
                {
                  key: `n-${idx}`,
                  style: idx % 2 === 1 ? [pdfStyles.tableRow, pdfStyles.tableRowZebra] : pdfStyles.tableRow,
                  wrap: false,
                },
                React.createElement(PdfText, { style: { width: "16%", fontWeight: 700 } }, pdfSafe(n.surveyRef)),
                React.createElement(PdfText, { style: { width: "28%" } }, pdfSafe(n.threadTitle)),
                React.createElement(PdfText, { style: { width: "18%" } }, pdfSafe(n.stage.replace(/_/g, " "))),
                React.createElement(PdfText, { style: { width: "24%" } }, pdfSafe(n.nextAction || "-")),
                React.createElement(PdfText, { style: { width: "14%", textAlign: "right" } }, pdfSafe(n.followUpDate || "-"))
              )
            ),
          ]),

      // F. Upcoming Activities & Milestones
      PdfSectionHeading("F", `Upcoming Activities & Milestones (${report.upcomingActivities.length})`),
      ...(report.upcomingActivities.length === 0
        ? [React.createElement(PdfText, { style: pdfStyles.muted }, "No upcoming milestones scheduled.")]
        : [
            React.createElement(
              PdfView,
              { style: pdfStyles.tableHeader },
              React.createElement(PdfText, { style: { width: "16%", color: "#FFFFFF" } }, "Due Date"),
              React.createElement(PdfText, { style: { width: "18%", color: "#FFFFFF" } }, "Venue Ref"),
              React.createElement(PdfText, { style: { width: "48%", color: "#FFFFFF" } }, "Milestone / Activity"),
              React.createElement(PdfText, { style: { width: "18%", color: "#FFFFFF", textAlign: "right" } }, "Status")
            ),
            ...report.upcomingActivities.map((u, idx) =>
              React.createElement(
                PdfView,
                {
                  key: `ua-${idx}`,
                  style: idx % 2 === 1 ? [pdfStyles.tableRow, pdfStyles.tableRowZebra] : pdfStyles.tableRow,
                  wrap: false,
                },
                React.createElement(PdfText, { style: { width: "16%", fontWeight: 700 } }, pdfSafe(u.dueDate)),
                React.createElement(PdfText, { style: { width: "18%" } }, pdfSafe(u.surveyRef)),
                React.createElement(PdfText, { style: { width: "48%" } }, pdfSafe(u.title)),
                React.createElement(PdfText, { style: { width: "18%", textAlign: "right" } }, pdfSafe(u.status.replace(/_/g, " ")))
              )
            ),
          ]),

      // G. Team Performance
      PdfSectionHeading("G", `Team Performance (${report.teamPerformance.length})`),
      ...(report.teamPerformance.length === 0
        ? [React.createElement(PdfText, { style: pdfStyles.muted }, "No task assignments in scope.")]
        : [
            React.createElement(
              PdfView,
              { style: pdfStyles.tableHeader },
              React.createElement(PdfText, { style: { width: "40%", color: "#FFFFFF" } }, "Team Member"),
              React.createElement(PdfText, { style: { width: "15%", color: "#FFFFFF", textAlign: "right" } }, "Assigned"),
              React.createElement(PdfText, { style: { width: "15%", color: "#FFFFFF", textAlign: "right" } }, "Completed"),
              React.createElement(PdfText, { style: { width: "15%", color: "#FFFFFF", textAlign: "right" } }, "Outstanding"),
              React.createElement(PdfText, { style: { width: "15%", color: "#FFFFFF", textAlign: "right" } }, "Completion")
            ),
            ...report.teamPerformance.map((tp, idx) => {
              const pct = tp.assigned > 0 ? Math.round((tp.completed / tp.assigned) * 100) : 0;
              return React.createElement(
                PdfView,
                {
                  key: `tp-${idx}`,
                  style: idx % 2 === 1 ? [pdfStyles.tableRow, pdfStyles.tableRowZebra] : pdfStyles.tableRow,
                  wrap: false,
                },
                React.createElement(PdfText, { style: { width: "40%", fontWeight: 700 } }, pdfSafe(tp.memberName)),
                React.createElement(PdfText, { style: { width: "15%", textAlign: "right" } }, String(tp.assigned)),
                React.createElement(PdfText, { style: { width: "15%", textAlign: "right", color: "#065F46" } }, String(tp.completed)),
                React.createElement(PdfText, { style: { width: "15%", textAlign: "right" } }, String(tp.outstanding)),
                React.createElement(PdfText, { style: { width: "15%", textAlign: "right", fontWeight: 700, color: THEME.darkTeal } }, `${pct}%`)
              );
            }),
          ]),

      // H. Management Attention
      PdfSectionHeading("H", "Management Attention & Escalations"),
      React.createElement(
        PdfView,
        { style: pdfStyles.warnBox },
        ...(report.managementAttention.length === 0
          ? [React.createElement(PdfText, { key: "none", style: pdfStyles.bullet }, "No critical escalations flagged for this reporting period.")]
          : report.managementAttention.map((item, idx) =>
              React.createElement(
                PdfText,
                { key: `ma-${idx}`, style: pdfStyles.bullet },
                pdfSafe(`${idx + 1}. ${item}`)
              )
            ))
      ),

      // Optional I. Hotel Room-Block Summary
      ...(hotelSummary && hotelSummary.totalHotels > 0
        ? [
            PdfSectionHeading("I", "Hotel Accommodation & Room-Block Summary"),
            React.createElement(
              PdfText,
              { style: pdfStyles.bullet },
              pdfSafe(
                `Total Inspected Hotels: ${hotelSummary.totalHotels} (${hotelSummary.activeHotels} active) | Total Blockable Rooms: ${hotelSummary.totalBlockableRooms.toLocaleString("en-IN")} | Status Breakdown: ${hotelSummary.byStatus.map((s) => `${s.status.replace(/_/g, " ")}: ${s.count}`).join(", ")}`
              )
            ),
          ]
        : []),

      // Fixed Footer
      React.createElement(
        PdfView,
        { style: pdfStyles.footer, fixed: true },
        React.createElement(
          PdfText,
          null,
          pdfSafe(`${report.companyName} | ${report.referenceNo} | ${report.maxConfidentiality} | Generated ${report.generatedAt.slice(0, 10)}`)
        ),
        React.createElement(PdfText, {
          render: ({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`,
        })
      )
    )
  );

  const bytes = await renderToBuffer(doc);
  return Buffer.from(bytes);
}

// ============================================================================
// 2. EXECUTIVE EXCEL EXPORT (ExcelJS)
// ============================================================================

function styleBanner(ws: ExcelJS.Worksheet, title: string, span: number) {
  const row = ws.addRow([title]);
  ws.mergeCells(row.number, 1, row.number, span);
  row.height = 26;
  const c = row.getCell(1);
  c.font = { name: "Calibri", bold: true, size: 13, color: { argb: "FFFFFFFF" } };
  c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${THEME.darkTealHex}` } };
  c.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
}

function styleHeaderRow(row: ExcelJS.Row) {
  row.height = 22;
  row.eachCell((cell) => {
    cell.font = { name: "Calibri", bold: true, size: 10, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${THEME.accentTealHex}` } };
    cell.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
  });
}

function styleRow(row: ExcelJS.Row, zebra: boolean, bold = false) {
  row.eachCell((cell) => {
    cell.font = { name: "Calibri", bold, size: 10, color: { argb: `FF${THEME.textDarkHex}` } };
    if (zebra) {
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${THEME.zebraBgHex}` } };
    }
    cell.alignment = { vertical: "top", wrapText: true };
    cell.border = { bottom: { style: "thin", color: { argb: `FF${THEME.borderHex}` } } };
  });
}

export async function renderWeeklyReportXlsx(
  report: WeeklyReportPayload
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = report.preparedBy;
  wb.created = new Date();

  const summary = wb.addWorksheet("Executive Summary", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  styleBanner(summary, `${report.companyName.toUpperCase()} — ${report.title}`, 4);
  const meta: Array<[string, string | number]> = [
    ["Reference", report.referenceNo],
    ["Reporting Period", `${report.periodStart} to ${report.periodEnd}`],
    ["Prepared By", report.preparedBy],
    ["Classification", report.maxConfidentiality],
    ["Generated", report.generatedAt.slice(0, 10)],
  ];
  meta.forEach((m, i) => {
    const r = summary.addRow(m);
    styleRow(r, i % 2 === 1);
    r.getCell(1).font = { name: "Calibri", bold: true, size: 10, color: { argb: `FF${THEME.darkTealHex}` } };
  });
  summary.addRow([]);
  styleHeaderRow(summary.addRow(["Executive KPI Metric", "Value"]));
  const kpis: Array<[string, number]> = [
    ["Total Active Surveys / Venues", report.executiveSummary.totalActiveSurveys],
    ["New Surveys in Period", report.executiveSummary.newSurveysInPeriod],
    ["Completed Surveys in Period", report.executiveSummary.completedSurveysInPeriod],
    ["Surveys Awaiting Evaluation", report.executiveSummary.awaitingEvaluation],
    ["Overall Task Progress (%)", report.executiveSummary.overallProgressPercent],
    ["Total Tasks", report.taskSummary.totalTasks],
    ["Completed Tasks", report.taskSummary.completedTasks],
    ["Pending Tasks", report.taskSummary.pendingTasks],
    ["Overdue Tasks", report.taskSummary.overdueTasks],
  ];
  if (report.hotelSummary) {
    kpis.push(
      ["Active Surrounding Hotels", report.hotelSummary.activeHotels],
      ["Total Blockable Hotel Rooms", report.hotelSummary.totalBlockableRooms]
    );
  }
  kpis.forEach((k, i) => {
    const r = summary.addRow(k);
    styleRow(r, i % 2 === 1);
    r.getCell(2).numFmt = "#,##0";
  });

  const surveysSheet = wb.addWorksheet("Survey Evaluations", {
    views: [{ state: "frozen", ySplit: 2 }],
  });
  styleBanner(surveysSheet, "VENUE & SURVEY EVALUATIONS", 7);
  styleHeaderRow(
    surveysSheet.addRow(["Ref #", "Title", "Status", "Evaluation", "Advantages", "Disadvantages", "Risks"])
  );
  report.surveyEvaluations.forEach((s, i) => {
    const r = surveysSheet.addRow([
      s.referenceNo,
      s.title,
      s.status,
      s.evaluation,
      s.advantages.join("; "),
      s.disadvantages.join("; "),
      s.risks.join("; "),
    ]);
    styleRow(r, i % 2 === 1);
  });

  const costsSheet = wb.addWorksheet("Cost Summary", {
    views: [{ state: "frozen", ySplit: 2 }],
  });
  styleBanner(costsSheet, "COST SUMMARY", 5);
  if (report.venueChecklistCosts && report.venueChecklistCosts.length > 0) {
    styleHeaderRow(
      costsSheet.addRow(["Venue Ref", "Venue Title", "Selected Spaces", "Total Seating", "Field Estimate (INR)"])
    );
    report.venueChecklistCosts.forEach((vc, i) => {
      const r = costsSheet.addRow([
        vc.surveyRef,
        vc.venueTitle,
        vc.selectedSubVenues,
        vc.totalSeating,
        vc.grandTotalInr,
      ]);
      styleRow(r, i % 2 === 1);
      r.getCell(5).numFmt = '"₹"#,##0';
    });
    costsSheet.addRow([]);
  }
  styleHeaderRow(costsSheet.addRow(["Survey Ref", "Estimate Title", "Currency", "Status", "Grand Total"]));
  report.costSummary.bySurvey.forEach((c, i) => {
    const r = costsSheet.addRow([c.surveyRef, c.estimateTitle, c.currency, c.status, Number(c.grandTotal)]);
    styleRow(r, i % 2 === 1);
    r.getCell(5).numFmt = "#,##0.00";
  });
  costsSheet.addRow([]);
  styleHeaderRow(costsSheet.addRow(["Category", "Total"]));
  report.costSummary.byCategory.forEach((cat, i) => {
    const r = costsSheet.addRow([cat.categoryName, Number(cat.totalAmount)]);
    styleRow(r, i % 2 === 1);
    r.getCell(2).numFmt = "#,##0.00";
  });

  const negSheet = wb.addWorksheet("Negotiations", {
    views: [{ state: "frozen", ySplit: 2 }],
  });
  styleBanner(negSheet, "NEGOTIATION TRACKER", 7);
  styleHeaderRow(
    negSheet.addRow(["Survey Ref", "Thread", "Stage", "Proposed", "Counteroffer", "Next Action", "Follow-up"])
  );
  report.negotiationSummary.forEach((n, i) => {
    const r = negSheet.addRow([
      n.surveyRef,
      n.threadTitle,
      n.stage,
      n.proposedAmount ?? "",
      n.counterOfferAmount ?? "",
      n.nextAction ?? "",
      n.followUpDate ?? "",
    ]);
    styleRow(r, i % 2 === 1);
  });

  const upcomingSheet = wb.addWorksheet("Upcoming Activities", {
    views: [{ state: "frozen", ySplit: 2 }],
  });
  styleBanner(upcomingSheet, "UPCOMING ACTIVITIES & MILESTONES", 4);
  styleHeaderRow(upcomingSheet.addRow(["Due Date", "Survey Ref", "Milestone / Activity", "Status"]));
  report.upcomingActivities.forEach((u, i) => {
    const r = upcomingSheet.addRow([u.dueDate, u.surveyRef, u.title, u.status]);
    styleRow(r, i % 2 === 1);
  });

  const teamSheet = wb.addWorksheet("Team & Attention", {
    views: [{ state: "frozen", ySplit: 2 }],
  });
  styleBanner(teamSheet, "TEAM PERFORMANCE & MANAGEMENT ESCALATIONS", 4);
  styleHeaderRow(teamSheet.addRow(["Team Member", "Assigned", "Completed", "Outstanding"]));
  report.teamPerformance.forEach((tp, i) => {
    const r = teamSheet.addRow([tp.memberName, tp.assigned, tp.completed, tp.outstanding]);
    styleRow(r, i % 2 === 1);
  });
  teamSheet.addRow([]);
  styleHeaderRow(teamSheet.addRow(["Management Attention Items"]));
  report.managementAttention.forEach((item, i) => {
    const r = teamSheet.addRow([item]);
    styleRow(r, i % 2 === 1);
  });

  wb.worksheets.forEach((ws) => {
    ws.columns.forEach((col, i) => {
      col.width = i === 0 ? 24 : 26;
    });
  });

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

// ============================================================================
// 3. EXECUTIVE WORD EXPORT (docx)
// ============================================================================

const DOCX_BORDER = {
  top: { style: BorderStyle.SINGLE, size: 4, color: THEME.borderHex },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: THEME.borderHex },
  left: { style: BorderStyle.SINGLE, size: 4, color: THEME.borderHex },
  right: { style: BorderStyle.SINGLE, size: 4, color: THEME.borderHex },
};

function makeHeading(letter: string, title: string): Paragraph {
  return new Paragraph({
    spacing: { before: 280, after: 110 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: THEME.accentTealHex } },
    keepNext: true,
    children: [
      new TextRun({ text: `${letter}.  `, bold: true, size: 24, color: THEME.accentTealHex, font: "Calibri" }),
      new TextRun({ text: title.toUpperCase(), bold: true, size: 24, color: THEME.darkTealHex, font: "Calibri" }),
    ],
  });
}

function makeHeaderCell(text: string, alignRight = false): TableCell {
  return new TableCell({
    shading: { fill: THEME.darkTealHex, type: ShadingType.CLEAR },
    margins: { top: 85, bottom: 85, left: 105, right: 105 },
    borders: DOCX_BORDER,
    children: [
      new Paragraph({
        alignment: alignRight ? AlignmentType.RIGHT : AlignmentType.LEFT,
        children: [new TextRun({ text, bold: true, size: 18, color: THEME.whiteHex, font: "Calibri" })],
      }),
    ],
  });
}

function makeCell(text: string, zebra = false, bold = false, alignRight = false): TableCell {
  return new TableCell({
    shading: { fill: zebra ? THEME.zebraBgHex : THEME.whiteHex, type: ShadingType.CLEAR },
    margins: { top: 75, bottom: 75, left: 105, right: 105 },
    borders: DOCX_BORDER,
    children: [
      new Paragraph({
        alignment: alignRight ? AlignmentType.RIGHT : AlignmentType.LEFT,
        children: [new TextRun({ text: text || "—", bold, size: 18, color: THEME.textDarkHex, font: "Calibri" })],
      }),
    ],
  });
}

export async function renderWeeklyReportDocx(
  report: WeeklyReportPayload
): Promise<Buffer> {
  const children: (Paragraph | Table)[] = [];

  // Hero Cover Banner
  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 100, type: WidthType.PERCENTAGE },
              shading: { fill: THEME.darkTealHex, type: ShadingType.CLEAR },
              margins: { top: 220, bottom: 220, left: 240, right: 240 },
              borders: {
                top: { style: BorderStyle.NONE, size: 0, color: THEME.darkTealHex },
                bottom: { style: BorderStyle.SINGLE, size: 24, color: THEME.accentTealHex },
                left: { style: BorderStyle.NONE, size: 0, color: THEME.darkTealHex },
                right: { style: BorderStyle.NONE, size: 0, color: THEME.darkTealHex },
              },
              children: [
                new Paragraph({
                  spacing: { after: 60 },
                  children: [
                    new TextRun({
                      text: `${report.companyName.toUpperCase()}  |  EXECUTIVE WEEKLY REPORT  |  ${report.referenceNo}`,
                      bold: true,
                      size: 17,
                      color: "99D6DC",
                      font: "Calibri",
                    }),
                  ],
                }),
                new Paragraph({
                  spacing: { after: 70 },
                  children: [
                    new TextRun({ text: report.title, bold: true, size: 34, color: THEME.whiteHex, font: "Calibri" }),
                  ],
                }),
                new Paragraph({
                  children: [
                    new TextRun({
                      text: `Period: ${report.periodStart} to ${report.periodEnd}   •   Prepared by: ${report.preparedBy}   •   Classification: ${report.maxConfidentiality}`,
                      size: 18,
                      color: "CBD5E1",
                      font: "Calibri",
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
      ],
    })
  );

  children.push(new Paragraph({ spacing: { before: 120, after: 40 } }));

  // KPI Strip
  const kpiCell = (label: string, val: string, sub: string) =>
    new TableCell({
      width: { size: 25, type: WidthType.PERCENTAGE },
      shading: { fill: THEME.lightTealBgHex, type: ShadingType.CLEAR },
      margins: { top: 100, bottom: 100, left: 110, right: 110 },
      borders: {
        top: { style: BorderStyle.SINGLE, size: 14, color: THEME.accentTealHex },
        bottom: { style: BorderStyle.SINGLE, size: 4, color: THEME.borderHex },
        left: { style: BorderStyle.SINGLE, size: 4, color: THEME.borderHex },
        right: { style: BorderStyle.SINGLE, size: 4, color: THEME.borderHex },
      },
      children: [
        new Paragraph({
          children: [new TextRun({ text: label.toUpperCase(), bold: true, size: 15, color: THEME.accentTealHex, font: "Calibri" })],
        }),
        new Paragraph({
          spacing: { before: 30, after: 20 },
          children: [new TextRun({ text: val, bold: true, size: 26, color: THEME.darkTealHex, font: "Calibri" })],
        }),
        new Paragraph({
          children: [new TextRun({ text: sub, size: 15, color: THEME.textMutedHex, font: "Calibri" })],
        }),
      ],
    });

  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            kpiCell(
              "Active Venues",
              String(report.executiveSummary.totalActiveSurveys),
              `New: ${report.executiveSummary.newSurveysInPeriod} • Completed: ${report.executiveSummary.completedSurveysInPeriod}`
            ),
            kpiCell(
              "Task Progress",
              `${report.executiveSummary.overallProgressPercent}%`,
              `${report.taskSummary.completedTasks} of ${report.taskSummary.totalTasks} tasks completed`
            ),
            kpiCell(
              "Pending / Overdue",
              `${report.taskSummary.pendingTasks} / ${report.taskSummary.overdueTasks}`,
              `Awaiting eval: ${report.executiveSummary.awaitingEvaluation}`
            ),
            kpiCell(
              report.hotelSummary ? "Nearby Hotels" : "Cost Approvals",
              report.hotelSummary
                ? `${report.hotelSummary.activeHotels} Hotels`
                : `${report.costSummary.approvedCount} Approved`,
              report.hotelSummary
                ? `${report.hotelSummary.totalBlockableRooms.toLocaleString("en-IN")} Blockable Rooms`
                : `${report.costSummary.pendingApprovalCount} Pending Approval`
            ),
          ],
        }),
      ],
    })
  );

  // A. Executive Summary
  children.push(makeHeading("A", "Executive Summary"));
  children.push(
    new Paragraph({
      spacing: { after: 100 },
      children: [
        new TextRun({
          text: `Active Surveys: ${report.executiveSummary.totalActiveSurveys}  •  New in Period: ${report.executiveSummary.newSurveysInPeriod}  •  Completed: ${report.executiveSummary.completedSurveysInPeriod}  •  Awaiting Evaluation: ${report.executiveSummary.awaitingEvaluation}  •  Overall Task Completion: ${report.executiveSummary.overallProgressPercent}%.`,
          size: 19,
          color: THEME.textDarkHex,
          font: "Calibri",
        }),
      ],
    })
  );

  // B. Survey Evaluations
  children.push(makeHeading("B", "Venue & Survey Evaluations"));
  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            makeHeaderCell("Ref #"),
            makeHeaderCell("Venue / Survey"),
            makeHeaderCell("Status"),
            makeHeaderCell("Evaluation Summary"),
          ],
        }),
        ...report.surveyEvaluations.map(
          (s, i) =>
            new TableRow({
              children: [
                makeCell(s.referenceNo, i % 2 === 1, true),
                makeCell(s.title, i % 2 === 1, true),
                makeCell(s.status.replace(/_/g, " "), i % 2 === 1),
                makeCell(s.evaluation, i % 2 === 1),
              ],
            })
        ),
      ],
    })
  );

  // C. Task Summary
  children.push(makeHeading("C", "Task Execution Summary"));
  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            makeHeaderCell("Total Tasks"),
            makeHeaderCell("Completed"),
            makeHeaderCell("Pending"),
            makeHeaderCell("Overdue"),
          ],
        }),
        new TableRow({
          children: [
            makeCell(String(report.taskSummary.totalTasks), false, true),
            makeCell(String(report.taskSummary.completedTasks), false, true),
            makeCell(String(report.taskSummary.pendingTasks)),
            makeCell(String(report.taskSummary.overdueTasks), false, true),
          ],
        }),
      ],
    })
  );

  // D. Cost Summary
  children.push(makeHeading("D", "Cost Summary"));
  if (report.venueChecklistCosts && report.venueChecklistCosts.length > 0) {
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              makeHeaderCell("Venue Ref"),
              makeHeaderCell("Venue Name"),
              makeHeaderCell("Selected Spaces", true),
              makeHeaderCell("Seating", true),
              makeHeaderCell("Field Estimate (₹)", true),
            ],
          }),
          ...report.venueChecklistCosts.map(
            (vc, i) =>
              new TableRow({
                children: [
                  makeCell(vc.surveyRef, i % 2 === 1, true),
                  makeCell(vc.venueTitle, i % 2 === 1),
                  makeCell(String(vc.selectedSubVenues), i % 2 === 1, false, true),
                  makeCell(vc.totalSeating.toLocaleString("en-IN"), i % 2 === 1, false, true),
                  makeCell(fmtInrDocx(vc.grandTotalInr), i % 2 === 1, true, true),
                ],
              })
          ),
        ],
      })
    );
    children.push(new Paragraph({ spacing: { after: 80 } }));
  }

  if (report.costSummary.bySurvey.length > 0) {
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              makeHeaderCell("Survey Ref"),
              makeHeaderCell("Estimate"),
              makeHeaderCell("Status"),
              makeHeaderCell("Grand Total", true),
            ],
          }),
          ...report.costSummary.bySurvey.map(
            (c, i) =>
              new TableRow({
                children: [
                  makeCell(c.surveyRef, i % 2 === 1, true),
                  makeCell(c.estimateTitle, i % 2 === 1),
                  makeCell(c.status, i % 2 === 1),
                  makeCell(`${c.currency} ${c.grandTotal}`, i % 2 === 1, true, true),
                ],
              })
          ),
        ],
      })
    );
  }

  // E. Negotiation Summary
  children.push(makeHeading("E", "Negotiation Summary"));
  if (report.negotiationSummary.length === 0) {
    children.push(
      new Paragraph({
        children: [new TextRun({ text: "No negotiation updates recorded in scope.", italics: true, size: 19, color: THEME.textMutedHex, font: "Calibri" })],
      })
    );
  } else {
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              makeHeaderCell("Ref #"),
              makeHeaderCell("Thread"),
              makeHeaderCell("Stage"),
              makeHeaderCell("Next Action"),
              makeHeaderCell("Follow-Up"),
            ],
          }),
          ...report.negotiationSummary.map(
            (n, i) =>
              new TableRow({
                children: [
                  makeCell(n.surveyRef, i % 2 === 1, true),
                  makeCell(n.threadTitle, i % 2 === 1),
                  makeCell(n.stage.replace(/_/g, " "), i % 2 === 1),
                  makeCell(n.nextAction || "—", i % 2 === 1),
                  makeCell(n.followUpDate || "—", i % 2 === 1),
                ],
              })
          ),
        ],
      })
    );
  }

  // F. Upcoming Activities
  children.push(makeHeading("F", "Upcoming Activities & Milestones"));
  if (report.upcomingActivities.length === 0) {
    children.push(
      new Paragraph({
        children: [new TextRun({ text: "No upcoming milestones scheduled.", italics: true, size: 19, color: THEME.textMutedHex, font: "Calibri" })],
      })
    );
  } else {
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              makeHeaderCell("Due Date"),
              makeHeaderCell("Ref #"),
              makeHeaderCell("Activity / Milestone"),
              makeHeaderCell("Status"),
            ],
          }),
          ...report.upcomingActivities.map(
            (u, i) =>
              new TableRow({
                children: [
                  makeCell(u.dueDate, i % 2 === 1, true),
                  makeCell(u.surveyRef, i % 2 === 1),
                  makeCell(u.title, i % 2 === 1),
                  makeCell(u.status.replace(/_/g, " "), i % 2 === 1),
                ],
              })
          ),
        ],
      })
    );
  }

  // G. Team Performance
  children.push(makeHeading("G", "Team Performance"));
  if (report.teamPerformance.length === 0) {
    children.push(
      new Paragraph({
        children: [new TextRun({ text: "No team task assignments in scope.", italics: true, size: 19, color: THEME.textMutedHex, font: "Calibri" })],
      })
    );
  } else {
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              makeHeaderCell("Team Member"),
              makeHeaderCell("Assigned", true),
              makeHeaderCell("Completed", true),
              makeHeaderCell("Outstanding", true),
              makeHeaderCell("Completion %", true),
            ],
          }),
          ...report.teamPerformance.map((tp, i) => {
            const pct = tp.assigned > 0 ? Math.round((tp.completed / tp.assigned) * 100) : 0;
            return new TableRow({
              children: [
                makeCell(tp.memberName, i % 2 === 1, true),
                makeCell(String(tp.assigned), i % 2 === 1, false, true),
                makeCell(String(tp.completed), i % 2 === 1, false, true),
                makeCell(String(tp.outstanding), i % 2 === 1, false, true),
                makeCell(`${pct}%`, i % 2 === 1, true, true),
              ],
            });
          }),
        ],
      })
    );
  }

  // H. Management Attention
  children.push(makeHeading("H", "Management Attention & Escalations"));
  if (report.managementAttention.length === 0) {
    children.push(
      new Paragraph({
        children: [new TextRun({ text: "No critical items requiring management intervention.", italics: true, size: 19, color: THEME.textMutedHex, font: "Calibri" })],
      })
    );
  } else {
    report.managementAttention.forEach((m, idx) => {
      children.push(
        new Paragraph({
          spacing: { before: 40, after: 40 },
          shading: { fill: THEME.warnBgHex, type: ShadingType.CLEAR },
          border: { left: { style: BorderStyle.SINGLE, size: 18, color: THEME.warnBorderHex } },
          indent: { left: 100 },
          children: [
            new TextRun({ text: `${idx + 1}.  `, bold: true, size: 19, color: THEME.warnBorderHex, font: "Calibri" }),
            new TextRun({ text: m, size: 19, color: THEME.textDarkHex, font: "Calibri" }),
          ],
        })
      );
    });
  }

  // Optional I. Hotel Summary
  if (report.hotelSummary && report.hotelSummary.totalHotels > 0) {
    children.push(makeHeading("I", "Surrounding Hotels & Room-Block Summary"));
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: `Inspected Hotels: ${report.hotelSummary.totalHotels} (${report.hotelSummary.activeHotels} active)  •  Total Blockable Rooms: ${report.hotelSummary.totalBlockableRooms.toLocaleString("en-IN")}  •  By Status: ${report.hotelSummary.byStatus.map((s) => `${s.status.replace(/_/g, " ")} (${s.count})`).join(", ")}`,
            size: 19,
            color: THEME.textDarkHex,
            font: "Calibri",
          }),
        ],
      })
    );
  }

  const doc = new DocxDocument({
    sections: [
      {
        properties: {
          page: { margin: { top: 820, bottom: 820, left: 860, right: 860 } },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: `${report.companyName}  •  ${report.referenceNo}  •  ${report.maxConfidentiality}`,
                    size: 16,
                    color: THEME.textMutedHex,
                    font: "Calibri",
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                border: { top: { style: BorderStyle.SINGLE, size: 6, color: THEME.accentTealHex } },
                spacing: { before: 80 },
                children: [
                  new TextRun({ text: `${report.companyName} Weekly Report   •   Page `, size: 16, color: THEME.textMutedHex, font: "Calibri" }),
                  new TextRun({ children: [PageNumber.CURRENT], size: 16, bold: true, color: THEME.darkTealHex, font: "Calibri" }),
                  new TextRun({ text: " of ", size: 16, color: THEME.textMutedHex, font: "Calibri" }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 16, bold: true, color: THEME.darkTealHex, font: "Calibri" }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });

  return Packer.toBuffer(doc);
}
