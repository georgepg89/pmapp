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

export async function renderCostBreakdownXlsx(
  data: CostExportPayload
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = data.preparedBy;
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Cost Breakdown");
  sheet.addRow(["Project Kochi Cost Estimation Breakdown"]);
  sheet.addRow(["Survey", `${data.surveyReferenceNo} - ${data.surveyTitle}`]);
  sheet.addRow(["Estimate", `${data.estimateTitle} (v${data.versionNumber} - ${data.status})`]);
  sheet.addRow(["Currency", data.currency]);
  sheet.addRow(["Prepared By", data.preparedBy]);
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
  headerRow.font = { bold: true };

  for (const item of data.lineItems) {
    sheet.addRow([
      item.categoryName,
      item.description,
      Number(item.quantity),
      item.unit,
      Number(item.unitPrice),
      Number(item.lineTotal),
      item.costStatus,
      item.vendorName ?? "",
    ]);
  }

  sheet.addRow([]);
  sheet.addRow(["Subtotal", "", "", "", "", Number(data.subtotal)]);
  sheet.addRow([`Contingency (${data.contingencyPercent}%)`, "", "", "", "", Number(data.contingencyAmount)]);
  sheet.addRow(["Additional Charges", "", "", "", "", Number(data.additionalCharges)]);
  sheet.addRow([`GST / Tax (${data.taxPercent}%)`, "", "", "", "", Number(data.taxAmount)]);
  const grandRow = sheet.addRow(["Grand Total", "", "", "", "", Number(data.grandTotal)]);
  grandRow.font = { bold: true };

  sheet.columns.forEach((col) => {
    col.width = 20;
  });

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

const pdfStyles = StyleSheet.create({
  page: { padding: 32, fontSize: 9, fontFamily: "Helvetica" },
  title: { fontSize: 16, fontWeight: "bold", marginBottom: 4 },
  meta: { fontSize: 9, color: "#475569", marginBottom: 12 },
  tableHeader: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#cbd5e1",
    paddingBottom: 4,
    fontWeight: "bold",
  },
  row: {
    flexDirection: "row",
    borderBottomWidth: 0.5,
    borderBottomColor: "#e2e8f0",
    paddingVertical: 4,
  },
  colCat: { width: "18%" },
  colDesc: { width: "36%" },
  colQty: { width: "14%", textAlign: "right" },
  colPrice: { width: "16%", textAlign: "right" },
  colTotal: { width: "16%", textAlign: "right" },
  summary: { marginTop: 14, alignItems: "flex-end" },
  summaryLine: { fontSize: 10, marginBottom: 2 },
  grandTotal: { fontSize: 12, fontWeight: "bold", marginTop: 4 },
  footer: { position: "absolute", bottom: 24, left: 32, right: 32, fontSize: 8, color: "#64748b" },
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
      React.createElement(Text, { style: pdfStyles.title }, `Cost Breakdown: ${data.estimateTitle}`),
      React.createElement(
        Text,
        { style: pdfStyles.meta },
        `${data.surveyReferenceNo} (${data.surveyTitle}) • v${data.versionNumber} (${data.status}) • Currency: ${data.currency}`
      ),
      React.createElement(
        View,
        { style: pdfStyles.tableHeader },
        React.createElement(Text, { style: pdfStyles.colCat }, "Category"),
        React.createElement(Text, { style: pdfStyles.colDesc }, "Description"),
        React.createElement(Text, { style: pdfStyles.colQty }, "Qty"),
        React.createElement(Text, { style: pdfStyles.colPrice }, "Unit Price"),
        React.createElement(Text, { style: pdfStyles.colTotal }, "Total")
      ),
      ...data.lineItems.map((item, idx) =>
        React.createElement(
          View,
          { key: String(idx), style: pdfStyles.row },
          React.createElement(Text, { style: pdfStyles.colCat }, item.categoryName),
          React.createElement(Text, { style: pdfStyles.colDesc }, item.description),
          React.createElement(Text, { style: pdfStyles.colQty }, `${item.quantity} ${item.unit}`),
          React.createElement(Text, { style: pdfStyles.colPrice }, item.unitPrice),
          React.createElement(Text, { style: pdfStyles.colTotal }, item.lineTotal)
        )
      ),
      React.createElement(
        View,
        { style: pdfStyles.summary },
        React.createElement(Text, { style: pdfStyles.summaryLine }, `Subtotal: ${data.currency} ${data.subtotal}`),
        React.createElement(
          Text,
          { style: pdfStyles.summaryLine },
          `Contingency (${data.contingencyPercent}%): ${data.currency} ${data.contingencyAmount}`
        ),
        React.createElement(
          Text,
          { style: pdfStyles.summaryLine },
          `GST / Tax (${data.taxPercent}%): ${data.currency} ${data.taxAmount}`
        ),
        React.createElement(
          Text,
          { style: pdfStyles.grandTotal },
          `Grand Total: ${data.currency} ${data.grandTotal}`
        )
      ),
      React.createElement(
        Text,
        { style: pdfStyles.footer },
        `Prepared by ${data.preparedBy} • Generated ${new Date().toISOString().slice(0, 10)}`
      )
    )
  );

  const uint8 = await renderToBuffer(doc);
  return Buffer.from(uint8);
}
