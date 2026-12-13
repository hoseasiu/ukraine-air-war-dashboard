import { alertMap } from "./alerts/alertMap.ts";
import { alertsAndLaunches } from "./alerts/alertsAndLaunches.ts";
import { assignStyles, comparisonAreas, DEFAULT_COMPARISON } from "./alerts/comparisonData.ts";
import { oblastComparison } from "./alerts/oblastComparison.ts";
import { attacksTab } from "./strikes/attacksTab.ts";
import { alertAreas, alertMonthly, excludedAlertAreas, formatDate } from "./data.ts";
import { volunteerChart } from "./alerts/volunteerChart.ts";
import { alertSource } from "./alerts/notes.ts";
import { alertComparisonNote, alertTiles } from "./summary/tileData.ts";
import { summaryTiles } from "./summary/tiles.ts";
import { defenseTab } from "./defense/defenseTab.ts";
import type { Filters } from "./filters/state.ts";
import { flightPage } from "./flight/flightPage.ts";
import { launchPage } from "./launch/launchPage.ts";
import { methodsPage } from "./methods/methodsPage.ts";
import { promptList } from "./teaching/promptList.ts";
import { FLIGHT_PROMPTS, TAB_PROMPTS } from "./teaching/prompts.ts";
import { primerPage } from "./weapons/primerPage.ts";

export interface Page {
  /** The URL hash, without "#". */
  id: string;
  /** Tab text. */
  nav: string;
  /** Chart tabs come first, then the reference pages, set apart in the nav. */
  group: "data" | "reference";
  heading: string;
  /** The filter controls shown under the heading. Leave out for a page that takes none. */
  filters?: {
    /** Shows the oblast picker. */
    oblasts?: boolean;
    notes: string[];
  };
  /** Draws the page below the heading and filters. Called again whenever the filters change. */
  render(container: HTMLElement, filters: Filters, setFilters: SetFilters): void;
}

/** Lets a chart change the filters, as the controls do. The page redraws. */
export type SetFilters = (change: Partial<Filters>) => void;

function heading(text: string): HTMLHeadingElement {
  const h3 = document.createElement("h3");
  h3.textContent = text;
  return h3;
}

function discussion(prompts: readonly string[]): HTMLElement {
  const section = document.createElement("div");
  section.append(heading("Questions to discuss"), promptList(prompts));
  return section;
}

/** The map's month, kept while the filters redraw the page. It isn't a filter, so it isn't in the URL. */
let mapMonth: string | undefined;

/** Each compared oblast's line style, kept so a line doesn't change color as others come and go. */
let comparisonStyles = new Map<string, number>();

const defaultComparisonNames = new Intl.ListFormat("en-US").format(
  DEFAULT_COMPARISON.map((id) => alertAreas.find((area) => area.id === id)!.name),
);


/** The first page is shown when the hash is empty or unknown. */
export const PAGES: [Page, ...Page[]] = [
  {
    id: "attacks",
    nav: "Attacks",
    group: "data",
    heading: "Attacks: scale and rhythm",
    filters: { notes: ["Strike data starts Sept 28, 2022."] },
    render(container, filters, setFilters) {
      container.append(attacksTab(filters, setFilters), discussion(TAB_PROMPTS.attacks));
    },
  },
  {
    id: "defense",
    nav: "Defense",
    group: "data",
    heading: "Air defense performance",
    filters: { notes: ["Strike data starts Sept 28, 2022."] },
    render(container, filters) {
      container.append(defenseTab(filters), discussion(TAB_PROMPTS.defense));
    },
  },
  {
    id: "alerts",
    nav: "Alerts",
    group: "data",
    heading: "Civilian burden from air-raid alerts",
    filters: {
      oblasts: true,
      notes: [
        "Weapon classes apply only to launch figures, not to alert hours.",
        "Chosen oblasts are outlined on the map and drawn in the comparison. With none chosen, " +
          `the comparison shows ${defaultComparisonNames}.`,
        `Official alert figures end ${formatDate(alertMonthly.lastDay)}, whatever months are selected. ` +
          "Volunteer figures for September to November 2026 have their own chart.",
      ],
    },
    render(container, filters) {
      const compared = comparisonAreas(filters.oblasts);
      comparisonStyles = assignStyles(compared, comparisonStyles);
      container.append(
        ...summaryTiles(
          alertTiles(alertMonthly, alertAreas, compared, excludedAlertAreas(), filters),
          [alertSource()],
          alertComparisonNote(alertMonthly, filters),
        ),
        alertMap({
          from: filters.from,
          to: filters.to,
          highlight: filters.oblasts,
          month: mapMonth,
          onMonthChange: (month) => {
            mapMonth = month;
          },
        }),
        oblastComparison({ from: filters.from, to: filters.to, oblasts: compared, styles: comparisonStyles }),
        alertsAndLaunches({ from: filters.from, to: filters.to, classes: filters.classes }),
        volunteerChart({ from: filters.from, to: filters.to }),
        discussion(TAB_PROMPTS.alerts),
      );
    },
  },
  {
    id: "weapons",
    nav: "Weapon classes",
    group: "reference",
    heading: "What the weapon classes include",
    render(container) {
      container.append(primerPage());
    },
  },
  {
    id: "range-speed",
    nav: "Range and speed",
    group: "reference",
    heading: "Range, speed and time over distance",
    render(container) {
      container.append(flightPage(), discussion(FLIGHT_PROMPTS));
    },
  },
  {
    id: "launch-areas",
    nav: "Launch areas",
    group: "reference",
    heading: "Nominal times from reported launch areas",
    render(container) {
      container.append(launchPage());
    },
  },
  {
    id: "methods",
    nav: "Data & Methods",
    group: "reference",
    heading: "Data and methods",
    render(container) {
      container.append(methodsPage());
    },
  },
];
