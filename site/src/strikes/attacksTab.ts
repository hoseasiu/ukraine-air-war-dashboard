/** Tab A: scale and rhythm of attacks (plan §2 A1–A4, §6). */
import { monthlyTable, nightTable } from "../data.ts";
import { MASSIVE_SETTING, readSetting } from "../filters/definitions.ts";
import { settingControl } from "../filters/settingControl.ts";
import type { Filters } from "../filters/state.ts";
import type { SetFilters } from "../pages.ts";
import { withTerms } from "../glossary/popover.ts";
import { conditionsChart } from "./conditionsChart.ts";
import { daytimeChart, daytimeWindowText } from "./daytimeChart.ts";
import { gapSizeChart } from "./gapSizeChart.ts";
import { atPercentile, ordinal } from "./massive.ts";
import { classMixChart, monthlyLaunchChart } from "./monthlyCharts.ts";
import { nightBreakdown } from "./nightBreakdown.ts";
import { massiveGapChart, nightCalendar, weekdayChart } from "./rhythm.ts";
import { salvoHistogram } from "./salvoHistogram.ts";
import { create, strikeSource } from "./shared.ts";
import { attackTiles, comparisonNote } from "../summary/tileData.ts";
import { summaryTiles } from "../summary/tiles.ts";
import { largestNight, massiveDates, monthsShown, type NightTable } from "./strikeData.ts";

/** The night chosen for the breakdown, kept while the filters redraw the page. It isn't a filter. */
let chosenNight: string | undefined;
/** Whether the monthly chart shows event markers, kept the same way. */
let showEvents = false;
/** Whether each multi-panel chart is on one scale, kept the same way. */
let monthlySameScale = false;
let mixSameScale = false;

function paragraph(text: string): HTMLParagraphElement {
  const p = create("p");
  p.append(...withTerms(text));
  return p;
}

/** Why daytime reports are shown apart (#129). The owner approved this wording. */
function daytimeNote(): HTMLParagraphElement {
  const note = paragraph(
    "Some Air Force reports cover daytime hours, when many people are at work or school, and an air-raid alert " +
      "then can interrupt both. The chart below shows the launches in those reports and the alert hours from " +
      `${daytimeWindowText()} on every day of the week. The alert hours count every alert, whatever its cause.`,
  );
  note.className = "tab-note";
  return note;
}

function breakdown(filters: Filters, table: NightTable): HTMLElement {
  const choices = massiveDates(table, filters);
  if (!choices.length) {
    return paragraph(
      "What was in one night: the months chosen have no massive night to break down. Widen “Months shown”.",
    );
  }
  return nightBreakdown({
    date: chosenNight && choices.includes(chosenNight) ? chosenNight : largestNight(table, choices)!,
    classes: filters.classes,
    choices,
    table,
    onDateChange: (date) => {
      chosenNight = date;
    },
  });
}

/** The charts that use the massive-night label, redrawn when its percentile changes. */
function massiveCharts(filters: Filters, percentile: number): HTMLElement[] {
  const table = atPercentile(nightTable, percentile);
  return [
    salvoHistogram(filters, { table }),
    breakdown(filters, table),
    nightCalendar(filters, { table }),
    weekdayChart(filters, { table }),
    massiveGapChart(filters, table),
    gapSizeChart(filters, table),
  ];
}

export function attacksTab(filters: Filters, setFilters: SetFilters): HTMLElement {
  const section = create("div");
  if (!monthsShown(monthlyTable, filters.from, filters.to).length) {
    section.append(paragraph("The months chosen are before the strike data starts. Widen “Months shown”."));
    return section;
  }
  section.append(
    ...summaryTiles(
      attackTiles(monthlyTable, nightTable, filters),
      [strikeSource()],
      comparisonNote(monthlyTable, monthsShown(monthlyTable, filters.from, filters.to)),
    ),
    monthlyLaunchChart(filters, {
      events: showEvents,
      onEventsChange: (events) => {
        showEvents = events;
      },
      sameScale: monthlySameScale,
      onSameScaleChange: (same) => {
        monthlySameScale = same;
      },
      onSelectMonths: (from, to) => setFilters({ from, to }),
    }),
    classMixChart(filters, {
      sameScale: mixSameScale,
      onSameScaleChange: (same) => {
        mixSameScale = same;
      },
    }),
    daytimeNote(),
    daytimeChart(filters),
  );

  // The slider stays put while the charts under it are redrawn, so it keeps focus.
  const charts = create("div");
  const draw = (percentile: number) => {
    // Holds the page's height while the charts are swapped, so the reader's place doesn't jump.
    charts.style.minHeight = `${charts.offsetHeight}px`;
    charts.replaceChildren(...massiveCharts(filters, percentile));
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        charts.style.minHeight = "";
      }),
    );
  };
  section.append(
    settingControl({
      setting: MASSIVE_SETTING,
      label: "Massive-night percentile",
      note:
        "Changes which nights the charts below call massive. Each year’s bar is worked out again in your browser " +
        "from the same nights. The published definition is the 95th percentile; the data and the guided tour keep it.",
      format: (value) => `${ordinal(value)} percentile`,
      onChange: draw,
    }),
    charts,
    conditionsChart(filters),
  );
  draw(readSetting(window.location.search, MASSIVE_SETTING));
  return section;
}
