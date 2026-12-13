/** Notes and credit shared by the alert line and panel charts. */
import { formatMonth } from "../chart/chartFrame.ts";
import type { ChartSource } from "../chart/sourceData.ts";
import { alertMonthly, formatDate } from "../data.ts";

export function paragraph(text: string): HTMLParagraphElement {
  const p = document.createElement("p");
  p.textContent = text;
  return p;
}

export function alertRangeNote(): string {
  return (
    `Official alert figures run from ${formatMonth(alertMonthly.months[0]!)} to ${formatDate(alertMonthly.lastDay)}. ` +
    "Widen “Months shown” to include some of them."
  );
}

/** The source of every alert chart. */
export function alertSource(): ChartSource {
  return {
    kind: "official_alerts",
    asOf: alertMonthly.lastDay,
    credit: () => paragraph("Alerts: official file of the Ukrainian air-raid sirens dataset (Vadimkin, MIT license)."),
  };
}
