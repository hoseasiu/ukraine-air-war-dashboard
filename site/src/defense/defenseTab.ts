/** Tab B: air defense performance (plan §2 B1–B3, §6). */
import { rateTable } from "../data.ts";
import { MINIMUM_SETTING, readSetting } from "../filters/definitions.ts";
import { settingControl } from "../filters/settingControl.ts";
import type { Filters } from "../filters/state.ts";
import { withTerms } from "../glossary/popover.ts";
import { create, strikeSource } from "../strikes/shared.ts";
import { monthsShown } from "../strikes/strikeData.ts";
import { comparisonNote, defenseTiles } from "../summary/tileData.ts";
import { summaryTiles } from "../summary/tiles.ts";
import { atMinimum, type RateTable } from "./defenseData.ts";
import { eventPanels } from "./eventPanels.ts";
import type { WindowDays } from "./eventWindowData.ts";
import { interceptRateChart } from "./interceptChart.ts";
import { saturationChart } from "./saturationChart.ts";
import { sizeBinChart } from "./sizeBinChart.ts";

function paragraph(text: string): HTMLParagraphElement {
  const p = create("p");
  p.append(...withTerms(text));
  return p;
}

/** The before/after choice, kept while the filters redraw the page. It isn't a filter, so it isn't in the URL. */
let eventChoice: { event: string; days: WindowDays } | undefined;
/** The saturation chart's view, kept the same way. */
let saturationSplit = false;
/** The intercept-rate chart's markers and panel sizes, kept the same way. */
let rateEvents = false;
let rateSameScale = false;

export function defenseTab(filters: Filters): HTMLElement {
  const section = create("div");
  const hasMonths = monthsShown(rateTable, filters.from, filters.to).length > 0;
  // What the minimum-launches setting changes is redrawn in its own boxes, so the slider keeps focus.
  const tiles = create("div");
  const rates = create("div");
  const events = create("div");

  const swap = (box: HTMLElement, ...content: HTMLElement[]) => {
    box.style.minHeight = `${box.offsetHeight}px`;
    box.replaceChildren(...content);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        box.style.minHeight = "";
      }),
    );
  };
  const draw = (minimum: number) => {
    const table: RateTable = atMinimum(rateTable, minimum);
    if (hasMonths) {
      swap(
        tiles,
        ...summaryTiles(
          defenseTiles(table, filters),
          [strikeSource()],
          comparisonNote(table, monthsShown(table, filters.from, filters.to)),
        ),
      );
      swap(
        rates,
        interceptRateChart(filters, undefined, {
          table,
          events: rateEvents,
          onEventsChange: (value) => {
            rateEvents = value;
          },
          sameScale: rateSameScale,
          onSameScaleChange: (same) => {
            rateSameScale = same;
          },
        }),
      );
    }
    // The windows come from the event's date, so these ignore the months chosen.
    swap(
      events,
      eventPanels({
        ...eventChoice,
        table,
        classes: filters.classes,
        onChange: (event, days) => {
          eventChoice = { event, days };
        },
      }),
    );
  };

  const control = settingControl({
    setting: MINIMUM_SETTING,
    label: "Minimum launches for a rate",
    note:
      "Changes which months and windows get an intercept rate: each needs this many launches with a reported " +
      "outcome. The published definition is 10; the data and the guided tour keep it. Missile classes still have " +
      "no rate where their reporting is restricted.",
    format: (value) => `${value} launches`,
    onChange: draw,
  });

  if (hasMonths) {
    section.append(
      tiles,
      control,
      rates,
      saturationChart(filters, undefined, {
        split: saturationSplit,
        onSplit: (split) => {
          saturationSplit = split;
        },
      }),
      sizeBinChart(filters),
    );
  } else {
    section.append(paragraph("The months chosen are before the strike data starts. Widen “Months shown”."), control);
  }
  section.append(events);
  draw(readSetting(window.location.search, MINIMUM_SETTING));
  return section;
}
