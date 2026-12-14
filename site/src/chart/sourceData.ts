/**
 * The source chips under each chart (#101): the kind of source and the month it
 * runs to. Each chart lists its sources, with the date taken from the built
 * files, and the frame checks the list against what the columns measure.
 *
 * The date is the source's, not that of the months a chart shows, so filters
 * don't change it. The full credit and links fold under the chips.
 *
 * No DOM or Vite imports here, so Node can test this file directly.
 */
import { MEASURES, type ColumnSpec, type Measure } from "./flags.ts";

export const SOURCE_CHIPS = {
  strikes: { label: "Strike reports", date: "to" },
  official_alerts: { label: "Official alerts", date: "to" },
  volunteer_alerts: { label: "Volunteer alerts", date: "to" },
  /** Reanalysis weather beside night sizes (#131). No column measure needs it. */
  weather: { label: "ERA5 weather", date: "to" },
  /** The weapon reference tables. Their date is when the pages were checked. */
  weapon_figures: { label: "Published weapon figures", date: "checked" },
  /** For chart-sample.html, which the production build leaves out. It stands in for any source. */
  sample: { label: "Invented sample", date: "to" },
} as const;

export type SourceKindId = keyof typeof SOURCE_CHIPS;

export interface ChartSource {
  kind: SourceKindId;
  /** YYYY-MM-DD, from the built files: the last day of the source's data, or when its pages were last checked. */
  asOf: string;
  /** The full credit and links. Built anew each time, since an element can only be in one place. */
  credit(): HTMLElement;
}

const month = new Intl.DateTimeFormat("en-US", { year: "numeric", month: "short", timeZone: "UTC" });

export function chipText({ kind, asOf }: Pick<ChartSource, "kind" | "asOf">): string {
  const day = new Date(asOf);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf) || Number.isNaN(day.getTime())) {
    throw new Error(`A source needs a YYYY-MM-DD date, got ${JSON.stringify(asOf)}`);
  }
  const { label, date } = SOURCE_CHIPS[kind];
  return `${label} · ${date} ${month.format(day)}`;
}

/** The kind of source a number has to come from. A delay the reader assumes has none. */
function neededKind(measure: Measure): SourceKindId | null {
  const { launchBased, alert } = MEASURES[measure];
  if (launchBased) return "strikes";
  if (measure === "volunteer_alert_hours") return "volunteer_alerts";
  if (alert) return "official_alerts";
  return measure === "nominal_range" || measure === "nominal_time" || measure === "published_profile"
    ? "weapon_figures"
    : null;
}

/** Refuses a chart whose chips don't cover what its columns measure. */
export function checkSources(sources: readonly Pick<ChartSource, "kind">[], columns: readonly ColumnSpec[]): void {
  if (!sources.length) throw new Error("A chart needs at least one source");
  const kinds = new Set(sources.map((source) => source.kind));
  if (kinds.size !== sources.length) throw new Error("A chart lists each kind of source once");
  if (kinds.has("sample")) return;
  for (const column of columns) {
    if (column.type !== "number") continue;
    const kind = neededKind(column.measure);
    if (kind && !kinds.has(kind)) {
      throw new Error(`Column ${column.key} measures "${column.measure}", but the chart lists no ${kind} source`);
    }
  }
}
