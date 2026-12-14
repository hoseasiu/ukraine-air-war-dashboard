/**
 * Where each figure on the site comes from, for the Data & Methods page. A new
 * chart or number needs a row here. Keep counts from the data out of the text.
 *
 * No DOM or Vite imports here, so Node can test this file directly.
 */

export interface Trace {
  figure: string;
  /** Tabs and guided stops that show it. */
  shownOn: string;
  /** How it's worked out from the built file. */
  method: string;
  /** Files in data/processed/, or in data/reference/ if handCompiled. */
  tables: string[];
  /** True for figures typed by hand into reference tables, not built from the data. */
  handCompiled?: true;
  /** Files that work it out, as paths from the repo root. */
  code: string[];
}

export const TRACES: readonly Trace[] = [
  {
    figure: "Headline: weapons launched",
    shownOn: "Stop 1",
    method: "Every published launch count in the monthly table, added up.",
    tables: ["monthly_by_class.json"],
    code: ["site/src/guided/headlineData.ts"],
  },
  {
    figure: "Headline: share reported destroyed",
    shownOn: "Stop 1",
    method:
      "Reported destroyed ÷ launches with an outcome, over all counted classes through July 2026, with no minimum count.",
    tables: ["monthly_by_class.json"],
    code: ["site/src/guided/headlineData.ts"],
  },
  {
    figure: "Headline: alert hours",
    shownOn: "Stop 1",
    method: "Mean of every area’s monthly alert hours, over every whole month of the alert table. An average month, not a total.",
    tables: ["alert_hours_monthly.json"],
    code: ["site/src/guided/headlineData.ts"],
  },
  {
    figure: "Monthly launches by class, and each class’s share",
    shownOn: "Tab A; stops 2 and 3",
    method:
      "The month’s published launches in a class, daytime reports included. A share divides by the month’s launches in all counted classes.",
    tables: ["monthly_by_class.json"],
    code: ["site/src/strikes/strikeData.ts", "pipeline/strikes.py"],
  },
  {
    figure: "Daytime reports and daytime alert hours by month",
    shownOn: "Tab A",
    method:
      "Published launches, and report entries, in daytime reports of the classes shown, with the entries that give no time of day. Below them, each month’s alert hours inside the daytime window, as a mean over areas.",
    tables: ["monthly_by_class.json", "alert_hours_monthly.json"],
    code: ["pipeline/strikes.py", "pipeline/alerts.py", "site/src/strikes/daytimeData.ts"],
  },
  {
    figure: "Night sizes by moonlight and weather",
    shownOn: "Tab A",
    method:
      "Each year’s nights are grouped by the night’s moonlight, or by its wind, cloud cover or near-freezing humid hours at one point. Each group shows the median and middle half of its night sizes in the classes shown.",
    tables: ["nights.json", "night_conditions.json"],
    code: ["pipeline/conditions.py", "site/src/strikes/conditionsData.ts"],
  },
  {
    figure: "Salvo sizes by year, with each year’s median, largest night and massive bar",
    shownOn: "Tab A; stop 4",
    method: "A night’s size is its published launches in the classes shown. Nights are counted in bins of sizes.",
    tables: ["nights.json"],
    code: ["site/src/strikes/strikeData.ts", "pipeline/strikes.py"],
  },
  {
    figure: "Night calendar, day-of-week bars and gaps between massive nights",
    shownOn: "Tab A; stop 6",
    method:
      "Night sizes by date; the median size and number of massive nights for each weekday; days from one massive night to the next.",
    tables: ["nights.json"],
    code: ["site/src/strikes/strikeData.ts", "site/src/strikes/rhythm.ts"],
  },
  {
    figure: "Days since the previous massive night against night size",
    shownOn: "Tab A",
    method:
      "Each massive night after the first: the days from the massive night before it, and its published launches in all counted classes.",
    tables: ["nights.json"],
    code: ["site/src/strikes/strikeData.ts", "site/src/strikes/gapSizeChart.ts"],
  },
  {
    figure: "Massive bars and intercept rates at other definition settings, and the readings tried at them",
    shownOn: "Tabs A and B; Data & Methods",
    method:
      "The same arithmetic as the published figures, done again in the browser: the chosen percentile of each year’s night sizes, or the pipeline’s monthly rates with another minimum number of launches.",
    tables: ["nights.json", "monthly_by_class.json"],
    code: ["site/src/strikes/massive.ts", "site/src/defense/defenseData.ts", "site/src/methods/robustness.ts"],
  },
  {
    figure: "One night by class, its launch areas and its place in the year",
    shownOn: "Tab A; stop 5",
    method:
      "That date’s rows by class. Launch areas are copied as reported, with no counts. Stop 5 picks the night with the most published launches.",
    tables: ["nights.json"],
    code: ["site/src/strikes/strikeData.ts"],
  },
  {
    figure: "Monthly intercept rate by class",
    shownOn: "Tab B; stop 7",
    method: "The pipeline’s rate, with both counts beside it. Gaps follow the intercept-rate definition below.",
    tables: ["monthly_by_class.json"],
    code: ["pipeline/strikes.py", "site/src/defense/defenseData.ts"],
  },
  {
    figure: "Saturation: night size against the number not reported destroyed",
    shownOn: "Tab B; stop 8",
    method: "Launches with an outcome minus reported destroyed, over the classes shown.",
    tables: ["nights.json"],
    code: ["site/src/defense/defenseData.ts"],
  },
  {
    figure: "Median share not reported destroyed, by size group",
    shownOn: "Tab B",
    method: "The median, over a year’s nights in a size group, of each night’s share. It stops at July 2026.",
    tables: ["nights.json"],
    code: ["site/src/defense/defenseData.ts"],
  },
  {
    figure: "Before and after an event",
    shownOn: "Tab B",
    method:
      "Reported destroyed and launches with an outcome, added up over the nights in equal windows on each side of the event’s date.",
    tables: ["nights.json"],
    code: ["site/src/defense/eventWindowData.ts"],
  },
  {
    figure: "Alert-hours map, with each area’s alert count",
    shownOn: "Tab E; stop 9",
    method:
      "One month of the monthly alert table. Beside the map on tab E, the same figures ranked from most hours to fewest, with excluded areas last and unranked.",
    tables: ["alert_hours_monthly.json"],
    code: ["pipeline/alerts.py", "site/src/alerts/alertData.ts", "site/src/alerts/rankedList.ts"],
  },
  {
    figure: "National alert hours above the map’s month slider",
    shownOn: "Tab E",
    method: "For each month the slider offers, the mean of the areas’ alert hours.",
    tables: ["alert_hours_monthly.json"],
    code: ["site/src/alerts/alertData.ts", "site/src/alerts/sparklineData.ts"],
  },
  {
    figure: "Alert hours for up to three areas",
    shownOn: "Tab E; stop 10",
    method: "Those areas’ rows of the monthly alert table.",
    tables: ["alert_hours_monthly.json"],
    code: ["pipeline/alerts.py", "site/src/alerts/comparisonData.ts"],
  },
  {
    figure: "Volunteer alert hours by area, September to November 2026",
    shownOn: "Tab E",
    method:
      "Each area’s volunteer alerts merged and added up by Kyiv-time month: hours when any part of it was under alert.",
    tables: ["alert_volunteer_monthly.json"],
    code: ["pipeline/alerts_volunteer.py", "site/src/alerts/volunteerData.ts"],
  },
  {
    figure: "Monthly launches beside alert hours",
    shownOn: "Tab E",
    method: "Monthly launches in the classes shown, and the mean of the areas’ alert hours. No correlation or ratio.",
    tables: ["monthly_by_class.json", "alert_hours_monthly.json"],
    code: ["site/src/alerts/alertLaunchData.ts"],
  },
  {
    figure: "Attacks tab summary: weapons launched, and the median and largest night",
    shownOn: "Tab A",
    method:
      "Published launches in the months and classes shown. Launches come from the monthly table, daytime reports included; the two night figures from the nights table, without them. A year-earlier figure is worked out the same way for the same months a year before, for 12 months or fewer that the tables cover in full.",
    tables: ["monthly_by_class.json", "nights.json"],
    code: ["site/src/summary/tileData.ts"],
  },
  {
    figure: "Defense tab summary: shares reported destroyed",
    shownOn: "Tab B",
    method:
      "Reported destroyed ÷ launches with an outcome over the months shown, with the monthly minimum count. The share over several classes and the missile-class shares stop at July 2026. A year-earlier share counts the same months a year before as its tile does, under the same minimum.",
    tables: ["monthly_by_class.json"],
    code: ["site/src/summary/tileData.ts"],
  },
  {
    figure: "Alerts tab summary: alert hours in an average month",
    shownOn: "Tab E",
    method:
      "The mean of the monthly alert table’s hours over the months shown: all areas, then each compared area. A year-earlier mean covers the same months a year before, for 12 months or fewer in the table.",
    tables: ["alert_hours_monthly.json"],
    code: ["site/src/summary/tileData.ts"],
  },
  {
    figure: "Weapon primer: speed categories, sizes, warheads, ranges and speeds",
    shownOn: "Weapon classes",
    method:
      "Copied by hand from the cited pages. Each figure is the widest span of the cited rows in one unit, and each row can be opened with its source. Nothing comes from the strike data except the names in each class.",
    tables: ["weapon_members.csv", "weapon_figures.csv", "weapon_sources.csv", "model_classes.csv"],
    handCompiled: true,
    code: ["site/src/weapons/weaponData.ts"],
  },
  {
    figure: "Weapon primer: scale drawings",
    shownOn: "Weapon classes",
    method:
      "Our own outlines. Each drawn dimension is one that a single cited page gives, checked against the figures table; the person’s height is chosen for comparison. Other proportions are approximate.",
    tables: ["weapon_figures.csv", "weapon_sources.csv"],
    handCompiled: true,
    code: ["site/src/weapons/drawings.ts"],
  },
  {
    figure: "Published range by weapon",
    shownOn: "Range and speed",
    method:
      "For each weapon in the five classes, the lowest and highest figure in its cited range rows. A weapon with none shows as unknown. Nothing comes from the strike data.",
    tables: ["weapon_members.csv", "weapon_figures.csv", "weapon_sources.csv"],
    handCompiled: true,
    code: ["site/src/flight/flightData.ts"],
  },
  {
    figure: "Nominal time over distance, by weapon class",
    shownOn: "Range and speed",
    method:
      "A distance divided by the slowest and by the fastest cited speed of any weapon in the class, each held for the whole distance, up to the class’s longest cited range. S-300 and S-400 speeds are left out because they’re published for air defense. Speeds published in Mach are converted at sea level, Mach 1 as 1,225 km/h. It isn’t a flight time.",
    tables: ["weapon_figures.csv", "weapon_members.csv", "weapon_sources.csv"],
    handCompiled: true,
    code: ["site/src/flight/flightData.ts"],
  },
  {
    figure: "Warning lead-time budget",
    shownOn: "Range and speed",
    method:
      "The distance the reader enters, divided by the same slowest and fastest cited speeds as the nominal time chart, less the two delays the reader enters. The delays are the reader’s assumptions: the site gives no values for them. What’s left is shown only once both are set. It isn’t a flight time or a warning time.",
    tables: ["weapon_figures.csv", "weapon_members.csv", "weapon_sources.csv"],
    handCompiled: true,
    code: ["site/src/flight/budgetData.ts", "site/src/flight/flightData.ts"],
  },
  {
    figure: "Speed categories, flight profiles and known gaps by class",
    shownOn: "Range and speed",
    method:
      "Speed categories are the members table’s. Each flight profile is our summary of what one cited page says about one weapon. Gaps list the weapons in a class with no cited speed, range or profile.",
    tables: ["weapon_members.csv", "weapon_figures.csv", "weapon_profiles.csv", "weapon_sources.csv"],
    handCompiled: true,
    code: ["site/src/flight/flightData.ts", "site/src/flight/flightPage.ts"],
  },
  {
    figure: "Reported Shahed-type flight profiles by period",
    shownOn: "Range and speed",
    method:
      "Copied by hand from the cited pages: each altitude or dive angle as one page gives it, with the page’s own words. A band runs from the lowest to the highest altitude cited for one reported period; an “up to” figure is a dashed line. A dive is drawn only at an angle a page gives, the steepest one, and a period with no figure says so. The side view is at true scale, so an angle is drawn as it is. Nothing comes from the strike data.",
    tables: ["weapon_profile_periods.csv", "weapon_sources.csv", "weapon_members.csv"],
    handCompiled: true,
    code: ["site/src/flight/profilePeriods.ts", "site/src/flight/profileChart.ts"],
  },
  {
    figure: "Straight-line distance from a reported launch area to each oblast",
    shownOn: "Launch areas",
    method:
      "The shortest and the longest great-circle distance between any part of the launch area (a point, or the outline of a region or Belarus) and any part of the oblast’s outline, rounded outward to 10 km. A pair that overlaps, touches or comes within 10 km shows only the longer distance, as “up to”. A launch area is listed for a class only if a strike report names it with that class and with a weapon whose speed the class uses. Aircraft bases, seas and directions aren’t computed. With all launch areas together, a row takes the smallest and the largest of theirs. Real paths are longer and indirect.",
    tables: ["launch_flight_times.json"],
    code: ["pipeline/flight_times.py", "site/src/launch/launchData.ts"],
  },
  {
    figure: "Nominal time from a reported launch area to each oblast",
    shownOn: "Launch areas",
    method:
      "The shorter distance divided by the fastest published speed used for the class, and the longer one by the slowest, with the same speeds as on the range and speed page. A pair partly beyond the class’s longest published range is marked, and one wholly beyond it has no time. With all launch areas together, the times come only from those within or partly within that range. It’s a nominal published estimate, not a flight time or a warning time.",
    tables: ["launch_flight_times.json"],
    code: ["pipeline/flight_times.py", "site/src/launch/launchData.ts"],
  },
  {
    figure: "Chart headlines",
    shownOn: "Tabs A, B and E",
    method:
      "Each is worked out from the rows its chart draws, so it follows the filters. The chart’s table gives those rows.",
    tables: ["monthly_by_class.json", "nights.json", "alert_hours_monthly.json"],
    code: ["site/src/summary/headlineText.ts"],
  },
];
