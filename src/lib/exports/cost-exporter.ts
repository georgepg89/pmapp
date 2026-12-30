import React from "react";
import ExcelJS from "exceljs";
import {
  Document,
  Page,
  renderToBuffer,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";

export interface CostExportPayload {
  surveyReferenceNo: string;
  surveyTitle: string;
  estimateTitle: string;
  versionNumber: number;
  status: string;
  currency: string;
  preparedBy: string;
  subtotal: string;
  contingencyPercent: string;
  contingencyAmount: string;
  taxPercent: string;
  taxAmount: string;
  additionalCharges: string;
  grandTotal: string;
  lineItems: Array<{
    categoryName: string;
    description: string;
    quantity: string;
    unit: string;
    unitPrice: string;
    lineTotal: string;
    costStatus: string;
    vendorName: string | null;
  }>;
}

const DARK_TEAL = "#0A2E36";
const ACCENT_TEAL = "#176C76";
const LIGHT_TEAL = "#EFF6F7";
const ZEBRA = "#F8FAFC";
const BORDER = "#CBD5E1";

export async function renderCostBreakdownXlsx(
  data: CostExportPayload
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = data.preparedBy;
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Cost Breakdown", {
    views: [{ state: "frozen", ySplit: 7 }],
  });

  const banner = sheet.addRow([
    `PROJECT KOCHI — COST ESTIMATION BREAKDOWN (${data.surveyReferenceNo})`,
  ]);
  sheet.mergeCells(1, 1, 1, 8);
  banner.height = 28;
  banner.getCell(1).font = { name: "Calibri", bold: true, size: 13, color: { argb: "FFFFFFFF" } };
  banner.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0A2E36" } };
  banner.getCell(1).alignment = { vertical: "middle", indent: 1 };

  const metaRows = [
    ["Survey / Venue", `${data.surveyReferenceNo} — ${data.surveyTitle}`],
    ["Estimate", `${data.estimateTitle} (v${data.versionNumber} — ${data.status})`],
    ["Currency", data.currency],
    ["Prepared By", data.preparedBy],
  ];
  metaRows.forEach((m, i) => {
    const r = sheet.addRow(m);
    r.getCell(1).font = { name: "Calibri", bold: true, color: { argb: "FF0A2E36" } };
    if (i % 2 === 1) {
      r.eachCell((c) => {
        c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
      });
    }
  });
  sheet.addRow([]);

  const headerRow = sheet.addRow([
    "Category",
    "Description",
    "Quantity",
    "Unit",
    "Unit Price",
    "Line Total",
    "Status",
    "Vendor",
  ]);
  headerRow.height = 22;
  headerRow.eachCell((cell) => {
    cell.font = { name: "Calibri", bold: true, size: 10, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF176C76" } };
    cell.alignment = { vertical: "middle", horizontal: "left" };
  });

  data.lineItems.forEach((item, idx) => {
    const row = sheet.addRow([
      item.categoryName,
      item.description,
      Number(item.quantity),
      item.unit,
      Number(item.unitPrice),
      Number(item.lineTotal),
      item.costStatus,
      item.vendorName ?? "",
    ]);
    row.eachCell((c) => {
      c.font = { name: "Calibri", size: 10 };
      if (idx % 2 === 1) {
        c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
      }
      c.border = { bottom: { style: "thin", color: { argb: "FFCBD5E1" } } };
    });
    row.getCell(5).numFmt = "#,##0.00";
    row.getCell(6).numFmt = "#,##0.00";
  });

  sheet.addRow([]);
  const summaryLines: Array<[string, number]> = [
    ["Subtotal", Number(data.subtotal)],
    [`Contingency (${data.contingencyPercent}%)`, Number(data.contingencyAmount)],
    ["Additional Charges", Number(data.additionalCharges)],
    [`GST / Tax (${data.taxPercent}%)`, Number(data.taxAmount)],
  ];
  summaryLines.forEach(([label, val]) => {
    const r = sheet.addRow([label, "", "", "", "", val]);
    r.getCell(1).font = { name: "Calibri", bold: true };
    r.getCell(6).numFmt = "#,##0.00";
  });
  const grandRow = sheet.addRow(["GRAND TOTAL", "", "", "", "", Number(data.grandTotal)]);
  grandRow.eachCell((c) => {
    c.font = { name: "Calibri", bold: true, size: 11, color: { argb: "FF0A2E36" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEFF6F7" } };
  });
  grandRow.getCell(6).numFmt = "#,##0.00";

  sheet.columns = [
    { width: 22 },
    { width: 34 },
    { width: 12 },
    { width: 12 },
    { width: 16 },
    { width: 18 },
    { width: 14 },
    { width: 22 },
  ];

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

const pdfStyles = StyleSheet.create({
  page: { padding: 28, paddingBottom: 44, fontSize: 8.5, fontFamily: "Helvetica", color: "#0F172A" },
  banner: {
    backgroundColor: DARK_TEAL,
    borderRadius: 6,
    padding: 14,
    marginBottom: 14,
    borderBottomWidth: 3,
    borderBottomColor: ACCENT_TEAL,
  },
  eyebrow: { fontSize: 7.5, fontWeight: 700, color: "#99D6DC", marginBottom: 3 },
  title: { fontSize: 15, fontWeight: 700, color: "#FFFFFF", marginBottom: 4 },
  meta: { fontSize: 8, color: "#CBD5E1" },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: DARK_TEAL,
    color: "#FFFFFF",
    paddingVertical: 5,
    paddingHorizontal: 6,
    fontWeight: 700,
    fontSize: 8,
  },
  row: {
    flexDirection: "row",
    borderBottomWidth: 0.5,
    borderBottomColor: BORDER,
    paddingVertical: 4.5,
    paddingHorizontal: 6,
    fontSize: 8,
  },
  zebra: { backgroundColor: ZEBRA },
  colCat: { width: "18%" },
  colDesc: { width: "36%" },
  colQty: { width: "14%", textAlign: "right" },
  colPrice: { width: "16%", textAlign: "right" },
  colTotal: { width: "16%", textAlign: "right" },
  summaryBox: {
    marginTop: 14,
    marginLeft: "50%",
    backgroundColor: LIGHT_TEAL,
    borderWidth: 0.75,
    borderColor: BORDER,
    borderTopWidth: 2,
    borderTopColor: ACCENT_TEAL,
    borderRadius: 4,
    padding: 10,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 3,
    fontSize: 8.5,
  },
  grandRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 5,
    paddingTop: 5,
    borderTopWidth: 1,
    borderTopColor: ACCENT_TEAL,
    fontSize: 10.5,
    fontWeight: 700,
    color: DARK_TEAL,
  },
  footer: {
    position: "absolute",
    bottom: 16,
    left: 28,
    right: 28,
    borderTopWidth: 0.75,
    borderTopColor: ACCENT_TEAL,
    paddingTop: 5,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 7.5,
    color: "#64748B",
  },
});

export async function renderCostBreakdownPdf(
  data: CostExportPayload
): Promise<Buffer> {
  const doc = React.createElement(
    Document,
    null,
    React.createElement(
      Page,
      { size: "A4", style: pdfStyles.page },
      React.createElement(
        View,
        { style: pdfStyles.banner },
        React.createElement(Text, { style: pdfStyles.eyebrow }, `PROJECT KOCHI | COST ESTIMATION BREAKDOWN | ${data.surveyReferenceNo}`),
        React.createElement(Text, { style: pdfStyles.title }, data.estimateTitle),
        React.createElement(
          Text,
          { style: pdfStyles.meta },
          `${data.surveyReferenceNo} (${data.surveyTitle}) | v${data.versionNumber} (${data.status}) | Currency: ${data.currency}`
        )
      ),
      React.createElement(
        View,
        { style: pdfStyles.tableHeader },
        React.createElement(Text, { style: [pdfStyles.colCat, { color: "#FFFFFF" }] }, "Category"),
        React.createElement(Text, { style: [pdfStyles.colDesc, { color: "#FFFFFF" }] }, "Description"),
        React.createElement(Text, { style: [pdfStyles.colQty, { color: "#FFFFFF" }] }, "Qty"),
        React.createElement(Text, { style: [pdfStyles.colPrice, { color: "#FFFFFF" }] }, "Unit Price"),
        React.createElement(Text, { style: [pdfStyles.colTotal, { color: "#FFFFFF" }] }, "Total")
      ),
      ...data.lineItems.map((item, idx) =>
        React.createElement(
          View,
          { key: String(idx), style: idx % 2 === 1 ? [pdfStyles.row, pdfStyles.zebra] : pdfStyles.row, wrap: false },
          React.createElement(Text, { style: pdfStyles.colCat }, item.categoryName),
          React.createElement(Text, { style: pdfStyles.colDesc }, item.description),
          React.createElement(Text, { style: pdfStyles.colQty }, `${item.quantity} ${item.unit}`),
          React.createElement(Text, { style: pdfStyles.colPrice }, item.unitPrice),
          React.createElement(Text, { style: [pdfStyles.colTotal, { fontWeight: 700 }] }, item.lineTotal)
        )
      ),
      React.createElement(
        View,
        { style: pdfStyles.summaryBox, wrap: false },
        React.createElement(
          View,
          { style: pdfStyles.summaryRow },
          React.createElement(Text, null, "Subtotal"),
          React.createElement(Text, null, `${data.currency} ${data.subtotal}`)
        ),
        React.createElement(
          View,
          { style: pdfStyles.summaryRow },
          React.createElement(Text, null, `Contingency (${data.contingencyPercent}%)`),
          React.createElement(Text, null, `${data.currency} ${data.contingencyAmount}`)
        ),
        React.createElement(
          View,
          { style: pdfStyles.summaryRow },
          React.createElement(Text, null, "Additional Charges"),
          React.createElement(Text, null, `${data.currency} ${data.additionalCharges}`)
        ),
        React.createElement(
          View,
          { style: pdfStyles.summaryRow },
          React.createElement(Text, null, `GST / Tax (${data.taxPercent}%)`),
          React.createElement(Text, null, `${data.currency} ${data.taxAmount}`)
        ),
        React.createElement(
          View,
          { style: pdfStyles.grandRow },
          React.createElement(Text, null, "GRAND TOTAL"),
          React.createElement(Text, null, `${data.currency} ${data.grandTotal}`)
        )
      ),
      React.createElement(
        View,
        { style: pdfStyles.footer, fixed: true },
        React.createElement(
          Text,
          null,
          `Project Kochi | Prepared by ${data.preparedBy} | Generated ${new Date().toISOString().slice(0, 10)}`
        ),
        React.createElement(Text, {
          render: ({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`,
        })
      )
    )
  );

  const uint8 = await renderToBuffer(doc);
  return Buffer.from(uint8);
}
