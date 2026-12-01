/**
 * Nominal times from reported launch areas to each oblast (#94): pick a weapon
 * class and a launch area, and read every oblast's range.
 *
 * The owner chose the distance (nearest to farthest), the "up to" wording and a
 * page of its own, and then approved the page and its wording, on Nov 30, 2026.
 * Changing the wording needs their review again.
 *
 * It's for retrospective analysis and the design of future warning systems.
 * Nothing here is live, and nothing is worded as warning or shelter advice
 * (AGENTS.md rule 7). It takes no filters and isn't a guided stop.
 */
import { liveChartFrame } from "../chart/chartFrame.ts";
import { alertAreas, formatDate, launchFlightTimes, publishedFigures, weaponClasses, weapons } from "../data.ts";
import { classBands, endText, hasBand, speedText, type ClassBand } from "../flight/flightData.ts";
import { weaponSource } from "../flight/notes.ts";
import { withTerms } from "../glossary/popover.ts";
import { strikeSource } from "../strikes/shared.ts";
import { citationBlock, link, mark } from "../weapons/citations.ts";
import { primerHash, type PrimerClassId } from "../weapons/weaponData.ts";
import { launchChartSpec } from "./launchChart.ts";
import { ALL_AREAS, grouped, launchAreasOf, viewRows } from "./launchData.ts";
import "../weapons/primer.css";
import "../flight/flight.css";
import "./launch.css";

type Content = Node | string;

function create<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = "",
  ...content: Content[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.append(...content);
  return element;
}

const classLabel = (id: string) => weaponClasses.find((entry) => entry.id === id)!.label;
const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const names = new Map(alertAreas.map((area) => [area.id, area.name]));

/** The reader's choice, kept while they visit other pages. It isn't a filter, so it isn't in the URL. */
let chosen: { classId?: PrimerClassId; area: string } = { area: ALL_AREAS };

function field(id: string, label: string): { wrap: HTMLElement; select: HTMLSelectElement } {
  const select = create("select");
  select.id = id;
  const name = create("label", "", label);
  name.htmlFor = id;
  return { wrap: create("div", "budget-field launch-field", name, select), select };
}

function options(select: HTMLSelectElement, entries: readonly (readonly [string, string])[], value: string): void {
  select.replaceChildren(...entries.map(([key, label]) => new Option(label, key, false, key === value)));
}

/** The speeds and range the chosen class's figures use, cited. */
function speedsUsed(band: ClassBand): HTMLElement {
  const cite = citationBlock();
  const item = (name: string, value: string, end: ClassBand["slowest"]) =>
    create(
      "li",
      "",
      `${name}, ${value}: ${endText(end)} `,
      cite.markers([end.figure.source]),
      ...mark([end.figure.source]),
    );
  const items = create(
    "ul",
    "",
    item("Slowest speed", speedText(band.slowest.value), band.slowest),
    item("Fastest speed", speedText(band.fastest.value), band.fastest),
    item("Longest range", `${number.format(band.longest.value)} km`, band.longest),
  );
  // Last, once every marker has its number.
  return create("div", "launch-speeds", items, ...cite.list(classLabel(band.classId)));
}

function leftOut(classId: PrimerClassId): HTMLElement {
  const own = launchFlightTimes.notComputed.filter((entry) => entry.classId === classId);
  if (!own.length) return create("p", "", "Every launch area reported for this class has figures.");
  const byReason = grouped(own, (entry) => entry.reason);
  return create(
    "dl",
    "launch-left-out",
    ...[...byReason].flatMap(([reason, entries]) => [
      create("dt", "", reason),
      // Semicolons, since some names have commas.
      create("dd", "", entries.map((entry) => entry.launchArea).join("; ")),
    ]),
  );
}

function boundaryCredit(): HTMLElement {
  const { targets, launchRegions } = launchFlightTimes.credits;
  return create(
    "p",
    "",
    "Distances use these outlines. Ukraine: ",
    targets.replace(/^Boundaries: /, ""),
    " ",
    link("https://creativecommons.org/licenses/by/3.0/igo/legalcode", "CC BY-IGO"),
    `. Russian regions and Belarus: ${launchRegions} Points: `,
    link("https://www.wikidata.org/", "Wikidata"),
    " (CC0).",
  );
}

export function launchPage(): HTMLElement {
  const bands = classBands(weapons, publishedFigures).filter(hasBand);
  chosen.classId ??= bands[0]!.classId;
  const coverage = { from: launchFlightTimes.firstDay, to: launchFlightTimes.lastDay };

  const classField = field("launch-class", "Weapon class");
  const areaField = field("launch-area", "Reported launch area");
  const controls = create("div", "budget-fields launch-controls", classField.wrap, areaField.wrap);
  options(
    classField.select,
    bands.map((band) => [band.classId, classLabel(band.classId)]),
    chosen.classId,
  );

  const sourcesOf = (band: ClassBand) => [
    ...new Set([band.slowest, band.fastest, band.longest].map((end) => end.figure.source)),
  ];

  const spec = () => {
    const classId = chosen.classId!;
    const areas = launchAreasOf(launchFlightTimes, classId);
    if (chosen.area !== ALL_AREAS && !areas.includes(chosen.area)) chosen.area = ALL_AREAS;
    options(
      areaField.select,
      [[ALL_AREAS, `All ${areas.length} together (widest spread)`], ...areas.map((area) => [area, area] as const)],
      chosen.area,
    );
    return launchChartSpec({
      classId,
      launchArea: chosen.area === ALL_AREAS ? null : chosen.area,
      rows: viewRows(launchFlightTimes, classId, chosen.area, names),
      coverage,
      roundKm: launchFlightTimes.roundKm,
      sources: [strikeSource(), weaponSource(allSources)],
      shownCredit: boundaryCredit(),
      controls,
    });
  };
  // Fixed when the frame is made, so it covers every class's ends.
  const allSources = [...new Set(bands.flatMap(sourcesOf))];

  const chart = liveChartFrame(spec());
  const details = create("div", "launch-details");
  const describe = () => {
    const band = bands.find((entry) => entry.classId === chosen.classId)!;
    details.replaceChildren(
      create("h3", "", "Speeds and range used for this class"),
      create(
        "p",
        "",
        "The same as on the ",
        link("#range-speed", "range and speed page"),
        ", where the gaps in each class are listed. They come from different weapons, and none is a typical " +
          "average over a flight. See also the ",
        link(primerHash(band.classId), "weapons in this class"),
        ".",
      ),
      speedsUsed(band),
      create("h3", "", "Reported launch areas with no figures for this class"),
      leftOut(band.classId),
    );
  };
  describe();

  classField.select.addEventListener("change", () => {
    chosen.classId = classField.select.value as PrimerClassId;
    chart.update(spec());
    describe();
  });
  areaField.select.addEventListener("change", () => {
    chosen.area = areaField.select.value;
    chart.update(spec());
  });

  const noTable = launchFlightTimes.classesLeftOut.map((entry) => classLabel(entry.classId));

  return create(
    "div",
    "flight launch",
    create(
      "p",
      "",
      ...withTerms(
        "How long a straight line from a reported launch area to each oblast would take at published speeds. This " +
          "is for looking back at the geography of the attacks, and for thinking about how a future warning system " +
          "could be designed. It isn’t live, it describes no particular launch, and it isn’t advice about any alert.",
      ),
    ),
    create(
      "p",
      "",
      "A launch area is listed for a class only if the strike reports from " +
        `${formatDate(coverage.from)} to ${formatDate(coverage.to)} name it with that class, and with a weapon ` +
        "whose speed is used. So the pairs show what was reported, not every possible one. A report naming " +
        "several places doesn’t say which weapon came from which, and unpublished reports may leave places out.",
    ),
    chart.element,
    details,
    create(
      "p",
      "",
      `No figures for ${new Intl.ListFormat("en-US").format(noTable.map((name) => `“${name}”`))}: it’s a way of ` +
        "reporting, not a type of weapon, so it has no published speed.",
    ),
  );
}
