/**
 * The changelog on Data & Methods, newest first. Add an entry when the data,
 * a definition or what a figure shows changes. Layout and styling changes don't
 * need one. Keep counts out, so a data refresh can't make an entry wrong.
 *
 * No DOM or Vite imports here, so Node can test this file directly.
 */
export interface ChangelogEntry {
  /** YYYY-MM-DD. */
  date: string;
  changes: string[];
}

export const CHANGELOG: readonly ChangelogEntry[] = [
  {
    date: "2026-12-14",
    changes: [
      "Range and speed page: added a side view of reported Shahed-type altitudes and dive angles by period, from earlier propeller drones to mid-2025 and to jet-powered variants in 2026. A new hand-compiled table holds each page’s figures, and six news and analysis pages were added to the weapon sources. The weapon tables’ figures and the flight profiles are unchanged. No count or rate changed.",
    ],
  },
  {
    date: "2026-12-13",
    changes: [
      "Attacks tab: added a chart of night sizes grouped by moonlight, wind, cloud cover and near-freezing humid hours, year by year. A new table holds these for every date: moonlight we calculate, and ERA5 reanalysis weather from Open-Meteo at Kyiv, Kursk and Primorsko-Akhtarsk. No earlier figure changed.",
      "Attacks tab: added a scatter of days since the previous massive night against night size, by year.",
      "Attacks and defense tabs: sliders let you try another massive-night percentile and another minimum number of launches for an intercept rate. The published definitions, the built figures already on the site and the guided tour are unchanged.",
      "The monthly table has a new column with the rate of each month below the 10-launch minimum, used only by the minimum slider. The intercept_rate column is unchanged.",
      "Data & Methods: added tables of whether some readings of the charts hold at other definition values.",
      "Attacks tab: added a chart of launches in daytime reports by month, above alert hours from 08:00 to 18:00. The monthly strike table gained daytime counts and a count of reports with no time of day, and the monthly alert table gained the daytime hours. No earlier figure changed.",
      "Alert figures from the official file now run to Aug 28, 2026. August is a part month: it’s flagged, and averages (the summary figures and the guided tour) still use whole months only, to July 2026. Earlier months are unchanged.",
      "Alerts tab: added a chart of volunteer (eTryvoga) alert hours by oblast for September to November 2026, from a later version of the same dataset. It counts time with any part of an oblast under alert, so it isn’t joined to the official figures. Donetsk and Dnipropetrovsk oblasts are left out. No strike figure changed.",
    ],
  },
  {
    date: "2026-11-30",
    changes: [
      "Added the launch-areas page and its table: straight-line distances and nominal published estimates of time, as ranges, from each launch area the strike reports name for a weapon class to each oblast. The speeds are the range and speed page’s. Russian region and Belarus outlines come from Natural Earth. No count or rate changed.",
      "Attacks, defense and alerts tabs: where 12 months or fewer are shown and the data covers the same months a year earlier, each summary figure now has that year-earlier figure under it, and the tile’s badges cover both.",
      "Monthly launches, class mix, intercept-rate and nominal-time charts can each be switched to one scale on every panel. The intercept-rate panels already ran from 0% to 100%; the switch makes them one size.",
      "Intercept-rate chart: optional numbered markers for the cited events. Monthly launches: dragging across the top panel chooses the months shown.",
      "Alert map: a list beside it ranks the areas by that month’s alert hours, with excluded areas last. Pointing at a month on one chart now marks it on the tab’s other monthly charts. No data or definition changed.",
      "Weapon-class and range-and-speed pages: citations are now numbered links, with a numbered source list under each weapon and class card. “Wikipedia only” is still written out. The same pages are cited, and no figure changed.",
      "Under each chart and row of summary figures, labels now name each kind of source and the month it runs to (for weapon figures, when the pages were checked). The full credits and links moved under “Sources and links”. The map’s boundary credit still shows. No data or figure changed.",
    ],
  },
  {
    date: "2026-11-29",
    changes: [
      "The footer and Data & Methods now call this a retrospective tool, no longer a teaching tool. No data or figure changed.",
      "Range and speed page: added a warning lead-time budget. For a weapon class and distance, it shows what’s left of the nominal time after a detection delay and a decision and alert delay that the reader sets. It gives no values for the delays and names no places. No published figure changed.",
      "Added the range and speed page: published ranges by weapon, nominal time over distance by weapon class from the slowest and fastest published speeds (leaving out S-300 and S-400 speeds, which are published for air defense), and each class’s speed categories, cited flight profiles and gaps. The ranges and speeds are the weapon reference tables’; the flight profiles are new. It names no places. No count or rate changed.",
    ],
  },
  {
    date: "2026-11-27",
    changes: [
      "Weapon classes: added a scale line drawing of one weapon in each class, beside a person for size. No figure or count changed.",
      "Added the weapon-class primer: a card for each of the five classes, with each member’s role, launch platform, speed category and cited published figures, and notes on mixed counts and excluded types. Data & Methods lists the pages it cites. No count or rate changed.",
    ],
  },
  {
    date: "2026-11-26",
    changes: [
      "Attacks, defense and alerts tabs: each starts with a few summary figures, with their dates and data-quality badges. Charts are headed by a line worked out from the figures they draw, with the chart’s name under it.",
      "Defense tab: the intercept-rate chart has large panels for drones and cruise missiles and dot plots for rarer classes, with reference lines. Months with too few launches for a rate now show as hollow markers under each panel; they still have no rate.",
      "Attacks tab: monthly launches show drones and the other classes in two panels, each on its own scale, with optional event markers; the class-mix panels are now one compact row, each labeled with its highest share.",
      "Added this Data & Methods page: sources, the weapon-class table, definitions, known gaps, how figures are traced and how to cite.",
      "Time charts shade the missile-reporting restriction, and alert-hour line charts shade the move to raion alerts. Data-quality badges now open their full text, and each chart tab lists its notes at the top.",
      "Attacks tab: salvo sizes for all years in one chart; new calendar colors; the one-night breakdown now shows the night among all of its year’s nights.",
      "Defense tab: the saturation chart shows all nights in one panel, with a summary by size group; the before/after panels became one chart with a row for each class.",
      "Alerts tab: mean alert hours by month now show above the map’s month slider.",
    ],
  },
  {
    date: "2026-11-25",
    changes: [
      "First version. Strike data from the Kaggle files dated Nov 21, 2026; alert data from a fixed commit of the sirens dataset, with alert figures ending at July 2026.",
      "Definitions settled: weapon classes, which reports count, massive nights, intercept rates, the missile-reporting restriction from Aug 11, 2026, and the alert-hours roll-up.",
      "Attacks, defense and alerts charts, guided mode, cited event annotations, glossary and discussion questions.",
      "Published as an early preview.",
    ],
  },
];
