/** Tab A: scale and rhythm of attacks (plan §2 A1–A4, §6). */
import { monthlyTable, nightTable } from "../data.ts";
import type { Filters } from "../filters/state.ts";
import type { SetFilters } from "../pages.ts";
import { withTerms } from "../glossary/popover.ts";
import { conditionsChart } from "./conditionsChart.ts";
import { daytimeChart, daytimeWindowText } from "./daytimeChart.ts";
import { classMixChart, monthlyLaunchChart } from "./monthlyCharts.ts";
import { nightBreakdown } from "./nightBreakdown.ts";
import { massiveGapChart, nightCalendar, weekdayChart } from "./rhythm.ts";
import { salvoHistogram } from "./salvoHistogram.ts";
import { create, strikeSource } from "./shared.ts";
import { attackTiles, comparisonNote } from "../summary/tileData.ts";
import { summaryTiles } from "../summary/tiles.ts";
import { largestNight, massiveDates, monthsShown } from "./strikeData.ts";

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

function breakdown(filters: Filters): HTMLElement {
  const choices = massiveDates(nightTable, filters);
  if (!choices.length) {
    return paragraph(
      "What was in one night: the months chosen have no massive night to break down. Widen “Months shown”.",
    );
  }
  return nightBreakdown({
    date: chosenNight && choices.includes(chosenNight) ? chosenNight : largestNight(nightTable, choices)!,
    classes: filters.classes,
    choices,
    onDateChange: (date) => {
      chosenNight = date;
    },
  });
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
    salvoHistogram(filters),
    breakdown(filters),
    nightCalendar(filters),
    weekdayChart(filters),
    massiveGapChart(filters),
    conditionsChart(filters),
  );
  return section;
}
