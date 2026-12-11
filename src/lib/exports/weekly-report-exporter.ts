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
  Document as DocxDocument,
  Footer,
  Header,
  HeadingLevel,
  Packer,
  PageNumber,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import type { WeeklyReportPayload } from "@/modules/reports/service";

// ============================================================================
// 1. PDF EXPORT (@react-pdf/renderer)
// ============================================================================

const pdfStyles = StyleSheet.create({
  page: { padding: 36, fontSize: 9, fontFamily: "Helvetica", paddingBottom: 50 },
  headerBar: {
    borderBottomWidth: 1.5,
    borderBottomColor: "#1d4ed8",
    paddingBottom: 8,
    marginBottom: 14,
  },
  brand: { fontSize: 10, color: "#1d4ed8", fontWeight: "bold", marginBottom: 2 },
  title: { fontSize: 16, fontWeight: "bold", marginBottom: 4 },
  meta: { fontSize: 8.5, color: "#475569" },
  sectionTitle: {
    fontSize: 11,
    fontWeight: "bold",
    color: "#0f172a",
    marginTop: 12,
    marginBottom: 6,
    borderBottomWidth: 0.5,
    borderBottomColor: "#cbd5e1",
    paddingBottom: 2,
  },
  row: { flexDirection: "row", paddingVertical: 3, borderBottomWidth: 0.5, borderBottomColor: "#e2e8f0" },
  th: { fontWeight: "bold", backgroundColor: "#f1f5f9", paddingVertical: 4 },
  col1: { width: "20%" },
  col2: { width: "35%" },
  col3: { width: "20%" },
  col4: { width: "25%", textAlign: "right" },
  bullet: { marginBottom: 3, fontSize: 9 },
  footer: {
    position: "absolute",
    bottom: 20,
    left: 36,
    right: 36,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 8,
    color: "#64748b",
  },
});

export async function renderWeeklyReportPdf(
  report: WeeklyReportPayload
): Promise<Buffer> {
  const doc = React.createElement(
    PdfDocument,
    null,
    React.createElement(
      PdfPage,
      { size: "A4", style: pdfStyles.page },
      React.createElement(
        PdfView,
        { style: pdfStyles.headerBar },
        React.createElement(PdfText, { style: pdfStyles.brand }, report.companyName),
        React.createElement(PdfText, { style: pdfStyles.title }, report.title),
        React.createElement(
          PdfText,
          { style: pdfStyles.meta },
          `Ref: ${report.referenceNo} • Period: ${report.periodStart} to ${report.periodEnd} • Prepared by: ${report.preparedBy} • Classification: ${report.maxConfidentiality}`
        )
      ),
      React.createElement(PdfText, { style: pdfStyles.sectionTitle }, "A. Executive Summary"),
      React.createElement(
        PdfText,
        { style: pdfStyles.bullet },
        `Active Surveys: ${report.executiveSummary.totalActiveSurveys} | New in Period: ${report.executiveSummary.newSurveysInPeriod} | Completed: ${report.executiveSummary.completedSurveysInPeriod} | Awaiting Evaluation: ${report.executiveSummary.awaitingEvaluation} | Overall Task Progress: ${report.executiveSummary.overallProgressPercent}%`
      ),

      React.createElement(PdfText, { style: pdfStyles.sectionTitle }, "B. Survey Evaluation"),
      ...report.surveyEvaluations.slice(0, 12).map((s, idx) =>
        React.createElement(
          PdfView,
          { key: `s-${idx}`, style: pdfStyles.row },
          React.createElement(PdfText, { style: pdfStyles.col1 }, s.referenceNo),
          React.createElement(PdfText, { style: pdfStyles.col2 }, s.title),
          React.createElement(PdfText, { style: pdfStyles.col3 }, s.status),
          React.createElement(
            PdfText,
            { style: pdfStyles.col4 },
            `Pros: ${s.advantages.length} / Cons: ${s.disadvantages.length} / Risks: ${s.risks.length}`
          )
        )
      ),

      React.createElement(PdfText, { style: pdfStyles.sectionTitle }, "C. Task Summary"),
      React.createElement(
        PdfText,
        { style: pdfStyles.bullet },
        `Total: ${report.taskSummary.totalTasks} | Completed: ${report.taskSummary.completedTasks} | Pending: ${report.taskSummary.pendingTasks} | Overdue: ${report.taskSummary.overdueTasks}`
      ),

      React.createElement(PdfText, { style: pdfStyles.sectionTitle }, "D. Cost Summary"),
      ...report.costSummary.bySurvey.slice(0, 10).map((c, idx) =>
        React.createElement(
          PdfView,
          { key: `c-${idx}`, style: pdfStyles.row },
          React.createElement(PdfText, { style: pdfStyles.col1 }, c.surveyRef),
          React.createElement(PdfText, { style: pdfStyles.col2 }, c.estimateTitle),
          React.createElement(PdfText, { style: pdfStyles.col3 }, c.status),
          React.createElement(PdfText, { style: pdfStyles.col4 }, `${c.currency} ${c.grandTotal}`)
        )
      ),

      React.createElement(PdfText, { style: pdfStyles.sectionTitle }, "E. Negotiation Summary"),
      ...report.negotiationSummary.slice(0, 8).map((n, idx) =>
        React.createElement(
          PdfText,
          { key: `n-${idx}`, style: pdfStyles.bullet },
          `${n.surveyRef} — ${n.threadTitle} [${n.stage}] ${n.nextAction ? `• Next: ${n.nextAction}` : ""}`
        )
      ),

      React.createElement(PdfText, { style: pdfStyles.sectionTitle }, "F. Upcoming Activities & G. Team Performance"),
      ...report.teamPerformance.slice(0, 10).map((tp, idx) =>
        React.createElement(
          PdfText,
          { key: `tp-${idx}`, style: pdfStyles.bullet },
          `${tp.memberName}: Assigned ${tp.assigned} | Completed ${tp.completed} | Outstanding ${tp.outstanding}`
        )
      ),

      React.createElement(PdfText, { style: pdfStyles.sectionTitle }, "H. Management Attention"),
      ...(report.managementAttention.length === 0
        ? [React.createElement(PdfText, { key: "none", style: pdfStyles.bullet }, "No critical escalations flagged for this period.")]
        : report.managementAttention.slice(0, 12).map((item, idx) =>
            React.createElement(PdfText, { key: `ma-${idx}`, style: pdfStyles.bullet }, `• ${item}`)
          )),

      React.createElement(
        PdfView,
        { style: pdfStyles.footer, fixed: true },
        React.createElement(
          PdfText,
          null,
          `${report.companyName} • ${report.maxConfidentiality} • Generated ${report.generatedAt.slice(0, 10)}`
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
// 2. EXCEL EXPORT (ExcelJS)
// ============================================================================

export async function renderWeeklyReportXlsx(
  report: WeeklyReportPayload
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = report.preparedBy;
  wb.created = new Date();

  const summary = wb.addWorksheet("Executive Summary");
  summary.addRow([report.companyName]);
  summary.addRow([report.title]);
  summary.addRow(["Reference", report.referenceNo]);
  summary.addRow(["Reporting Period", `${report.periodStart} to ${report.periodEnd}`]);
  summary.addRow(["Prepared By", report.preparedBy]);
  summary.addRow(["Classification", report.maxConfidentiality]);
  summary.addRow([]);
  summary.addRow(["Metric", "Value"]).font = { bold: true };
  summary.addRow(["Total Active Surveys", report.executiveSummary.totalActiveSurveys]);
  summary.addRow(["New Surveys in Period", report.executiveSummary.newSurveysInPeriod]);
  summary.addRow(["Completed Surveys in Period", report.executiveSummary.completedSurveysInPeriod]);
  summary.addRow(["Surveys Awaiting Evaluation", report.executiveSummary.awaitingEvaluation]);
  summary.addRow(["Overall Task Progress (%)", report.executiveSummary.overallProgressPercent]);
  summary.addRow(["Total Tasks", report.taskSummary.totalTasks]);
  summary.addRow(["Completed Tasks", report.taskSummary.completedTasks]);
  summary.addRow(["Overdue Tasks", report.taskSummary.overdueTasks]);

  const surveysSheet = wb.addWorksheet("Survey Evaluations");
  surveysSheet.addRow(["Ref #", "Title", "Status", "Evaluation", "Advantages", "Disadvantages", "Risks"]).font = { bold: true };
  for (const s of report.surveyEvaluations) {
    surveysSheet.addRow([
      s.referenceNo,
      s.title,
      s.status,
      s.evaluation,
      s.advantages.join("; "),
      s.disadvantages.join("; "),
      s.risks.join("; "),
    ]);
  }

  const costsSheet = wb.addWorksheet("Cost Summary");
  costsSheet.addRow(["Survey Ref", "Estimate Title", "Currency", "Status", "Grand Total"]).font = { bold: true };
  for (const c of report.costSummary.bySurvey) {
    costsSheet.addRow([c.surveyRef, c.estimateTitle, c.currency, c.status, Number(c.grandTotal)]);
  }
  costsSheet.addRow([]);
  costsSheet.addRow(["Category", "Total"]).font = { bold: true };
  for (const cat of report.costSummary.byCategory) {
    costsSheet.addRow([cat.categoryName, Number(cat.totalAmount)]);
  }

  const negSheet = wb.addWorksheet("Negotiations");
  negSheet.addRow(["Survey Ref", "Thread", "Stage", "Proposed", "Counteroffer", "Next Action", "Follow-up"]).font = { bold: true };
  for (const n of report.negotiationSummary) {
    negSheet.addRow([
      n.surveyRef,
      n.threadTitle,
      n.stage,
      n.proposedAmount ?? "",
      n.counterOfferAmount ?? "",
      n.nextAction ?? "",
      n.followUpDate ?? "",
    ]);
  }

  const teamSheet = wb.addWorksheet("Team & Attention");
  teamSheet.addRow(["Team Member", "Assigned", "Completed", "Outstanding"]).font = { bold: true };
  for (const tp of report.teamPerformance) {
    teamSheet.addRow([tp.memberName, tp.assigned, tp.completed, tp.outstanding]);
  }
  teamSheet.addRow([]);
  teamSheet.addRow(["Management Attention Items"]).font = { bold: true };
  for (const item of report.managementAttention) {
    teamSheet.addRow([item]);
  }

  wb.worksheets.forEach((ws) => {
    ws.columns.forEach((col) => {
      col.width = 24;
    });
  });

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

// ============================================================================
// 3. WORD EXPORT (docx)
// ============================================================================

function makeCell(text: string, bold = false): TableCell {
  return new TableCell({
    children: [
      new Paragraph({
        children: [new TextRun({ text, bold, size: 18 })],
      }),
    ],
  });
}

export async function renderWeeklyReportDocx(
  report: WeeklyReportPayload
): Promise<Buffer> {
  const surveyRows = [
    new TableRow({
      children: [
        makeCell("Ref #", true),
        makeCell("Survey Title", true),
        makeCell("Status", true),
        makeCell("Evaluation Summary", true),
      ],
    }),
    ...report.surveyEvaluations.map(
      (s) =>
        new TableRow({
          children: [
            makeCell(s.referenceNo),
            makeCell(s.title),
            makeCell(s.status),
            makeCell(s.evaluation),
          ],
        })
    ),
  ];

  const costRows = [
    new TableRow({
      children: [
        makeCell("Survey Ref", true),
        makeCell("Estimate", true),
        makeCell("Status", true),
        makeCell("Grand Total", true),
      ],
    }),
    ...report.costSummary.bySurvey.map(
      (c) =>
        new TableRow({
          children: [
            makeCell(c.surveyRef),
            makeCell(c.estimateTitle),
            makeCell(c.status),
            makeCell(`${c.currency} ${c.grandTotal}`),
          ],
        })
    ),
  ];

  const doc = new DocxDocument({
    sections: [
      {
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: `${report.companyName} | ${report.referenceNo} | ${report.maxConfidentiality}`,
                    size: 16,
                    color: "64748B",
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
                children: [
                  new TextRun({ text: "Page ", size: 16 }),
                  new TextRun({ children: [PageNumber.CURRENT], size: 16 }),
                  new TextRun({ text: " of ", size: 16 }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 16 }),
                ],
              }),
            ],
          }),
        },
        children: [
          new Paragraph({
            text: report.title,
            heading: HeadingLevel.TITLE,
          }),
          new Paragraph({
            text: `Reporting Period: ${report.periodStart} to ${report.periodEnd} | Prepared by: ${report.preparedBy} | Generated: ${report.generatedAt.slice(0, 10)}`,
          }),
          new Paragraph({ text: "A. Executive Summary", heading: HeadingLevel.HEADING_1 }),
          new Paragraph({
            text: `Active Surveys: ${report.executiveSummary.totalActiveSurveys}, New: ${report.executiveSummary.newSurveysInPeriod}, Completed: ${report.executiveSummary.completedSurveysInPeriod}, Awaiting Evaluation: ${report.executiveSummary.awaitingEvaluation}, Overall Task Completion: ${report.executiveSummary.overallProgressPercent}%.`,
          }),
          new Paragraph({ text: "B. Survey Evaluation", heading: HeadingLevel.HEADING_1 }),
          new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: surveyRows }),
          new Paragraph({ text: "C. Task Summary", heading: HeadingLevel.HEADING_1 }),
          new Paragraph({
            text: `Total Tasks: ${report.taskSummary.totalTasks} | Completed: ${report.taskSummary.completedTasks} | Pending: ${report.taskSummary.pendingTasks} | Overdue: ${report.taskSummary.overdueTasks}`,
          }),
          new Paragraph({ text: "D. Cost Summary", heading: HeadingLevel.HEADING_1 }),
          new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: costRows }),
          new Paragraph({ text: "E. Negotiation Summary", heading: HeadingLevel.HEADING_1 }),
          ...(report.negotiationSummary.length === 0
            ? [new Paragraph({ text: "No negotiation updates recorded in scope." })]
            : report.negotiationSummary.map(
                (n) =>
                  new Paragraph({
                    text: `${n.surveyRef} - ${n.threadTitle} (${n.stage})${n.nextAction ? ` | Next: ${n.nextAction}` : ""}`,
                  })
              )),
          new Paragraph({ text: "F. Upcoming Activities", heading: HeadingLevel.HEADING_1 }),
          ...(report.upcomingActivities.length === 0
            ? [new Paragraph({ text: "No upcoming milestones." })]
            : report.upcomingActivities.map(
                (u) => new Paragraph({ text: `${u.dueDate} | ${u.surveyRef}: ${u.title} (${u.status})` })
              )),
          new Paragraph({ text: "G. Team Performance", heading: HeadingLevel.HEADING_1 }),
          ...report.teamPerformance.map(
            (tp) =>
              new Paragraph({
                text: `${tp.memberName}: ${tp.assigned} assigned, ${tp.completed} completed, ${tp.outstanding} outstanding`,
              })
          ),
          new Paragraph({ text: "H. Management Attention", heading: HeadingLevel.HEADING_1 }),
          ...(report.managementAttention.length === 0
            ? [new Paragraph({ text: "No critical items requiring intervention." })]
            : report.managementAttention.map((m) => new Paragraph({ text: `• ${m}` }))),
        ],
      },
    ],
  });

  return Packer.toBuffer(doc);
}
