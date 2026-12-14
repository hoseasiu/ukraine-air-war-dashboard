/**
 * Range, speed and nominal time over distance by weapon class (#88): two charts
 * and the facts behind each class's band. Everything comes from the weapon
 * reference tables.
 *
 * Nothing here names a place or gives a time to one, and nothing is worded as
 * warning or shelter advice (AGENTS.md rule 7). The owner approved the page, its
 * wording, the flight profiles and the discussion prompt on Nov 29, 2026 (#88);
 * changing any of them needs their review again. The lead-time budget (#96) came
 * later, and the owner approved it on the same day (#96).
 */
import { flightProfiles, profilePeriods, publishedFigures, weaponClasses, weapons } from "../data.ts";
import { withTerms } from "../glossary/popover.ts";
import type { TermId } from "../glossary/terms.ts";
import { CLASS_STYLES, type ClassId } from "../theme/classStyles.ts";
import { classKeyFill, svgElement } from "../theme/marks.ts";
import { citationBlock, hidden, link, mark, type CitationBlock } from "../weapons/citations.ts";
import {
  PRIMER_CLASS_IDS,
  primerHash,
  type PrimerClassId,
} from "../weapons/weaponData.ts";
import {
  classBands,
  hasBand,
  rangeRows,
  speedCategories,
  speedText,
  timeRows,
  type BandEnd,
  type ClassBand,
  type NoBand,
} from "./flightData.ts";
import { budgetChart } from "./budgetChart.ts";
import { profileChart } from "./profileChart.ts";
import { rangeChart } from "./rangeChart.ts";
import { timeChart } from "./timeChart.ts";
import "../weapons/primer.css";
import "./flight.css";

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

const list = new Intl.ListFormat("en-US");
const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

const classLabel = (id: ClassId) => weaponClasses.find((entry) => entry.id === id)!.label;

function section(name: string, ...items: Content[]): Content[] {
  return [create("dt", "", name), ...items.map((item) => create("dd", "", item))];
}

/** A sentence or more as one piece of a list item. */
const part = (...content: Content[]) => create("span", "", ...content);

function categories(classId: PrimerClassId, cite: CitationBlock): Content[] {
  return speedCategories(weapons, classId).map(({ category, members, sources }) => {
    const names = list.format(members.map((member) => member.name));
    const label = category[0]!.toUpperCase() + category.slice(1);
    return part(`${label}: ${names}.`, ...(sources.length ? [" ", cite.markers(sources), ...mark(sources)] : []));
  });
}

function profiles(classId: PrimerClassId, seen: Set<TermId>, cite: CitationBlock): Content[] {
  const own = flightProfiles.filter((profile) => profile.member.classId === classId);
  const others = weapons.members.filter(
    (member) => member.classId === classId && !own.some((profile) => profile.member === member),
  );
  return [
    ...own.map((profile) =>
      part(
        create("strong", "", profile.member.name),
        ": ",
        ...withTerms(profile.text, seen),
        profile.note ? ` ${profile.note}` : "",
        " ",
        cite.markers(profile.sources),
        ...mark(profile.sources),
      ),
    ),
    ...(others.length ? [part(`No profile collected here for: ${list.format(others.map((m) => m.name))}.`)] : []),
  ];
}

/** An end of the band, with the figure it comes from and the table's notes on it. */
function bandEnd(name: string, value: string, end: BandEnd, noted: Set<string>, cite: CitationBlock): HTMLElement {
  const { figure, member } = end;
  // A weapon that sets two ends has its own note, which may cover either figure, written once.
  const note = noted.has(member.id) ? "" : member.note;
  noted.add(member.id);
  return part(
    `${name}, ${value}: ${member.name}. Published as ${figure.value}.`,
    figure.note ? ` ${figure.note}` : "",
    note ? ` ${note}` : "",
    " ",
    cite.markers([figure.source]),
    ...mark([figure.source]),
  );
}

function gaps(band: ClassBand): Content[] {
  const total = weapons.members.filter((member) => member.classId === band.classId).length;
  const without = (what: string, members: ClassBand["withoutSpeed"]) =>
    members.length ? [part(`No cited ${what}: ${list.format(members.map((member) => member.name))}.`)] : [];
  return [
    part(`The band’s speeds come from ${band.withSpeed.length} of the ${total} weapons listed in this class.`),
    ...without("speed", band.withoutSpeed),
    ...(band.speedLeftOut.length
      ? [
          part(
            `Speeds left out of the band because they’re published for air defense: ${list.format(
              band.speedLeftOut.map((member) => member.name),
            )}.`,
          ),
        ]
      : []),
    ...without("range", band.withoutRange),
    part("The sources collected here give no typical average speed over a whole flight."),
  ];
}

function classFacts(band: ClassBand | NoBand): HTMLElement {
  const seen = new Set<TermId>();
  const noted = new Set<string>();
  const cite = citationBlock();
  const swatch = svgElement("svg", { width: 24, height: 16, "aria-hidden": "true", focusable: "false" });
  swatch.classList.add("class-mark");
  swatch.append(svgElement("rect", { width: 24, height: 16, fill: classKeyFill(band.classId) }));
  const primer = link(
    primerHash(band.classId),
    "Every weapon and figure in this class",
    hidden(`: ${classLabel(band.classId)}`),
  );
  const card = create(
    "article",
    "flight-class",
    create("h4", "", swatch, " ", classLabel(band.classId)),
    create(
      "dl",
      "",
      ...section("Speed category", ...categories(band.classId, cite)),
      ...section("Typical flight profile", ...profiles(band.classId, seen, cite)),
      ...(hasBand(band)
        ? [
            ...section(
              "What sets the band",
              bandEnd("Slowest speed", speedText(band.slowest.value), band.slowest, noted, cite),
              bandEnd("Fastest speed", speedText(band.fastest.value), band.fastest, noted, cite),
              bandEnd("Longest range", `${number.format(band.longest.value)} km`, band.longest, noted, cite),
            ),
            ...section("Known gaps", ...gaps(band)),
          ]
        : section("Known gaps", band.reason)),
    ),
    create("p", "", primer, "."),
  );
  // Last, once every marker above has its number.
  card.append(...cite.list(classLabel(band.classId)));
  card.style.borderTopColor = CLASS_STYLES[band.classId].color;
  return card;
}

export function flightPage(): HTMLElement {
  const bands = classBands(weapons, publishedFigures);
  const members = weapons.members.filter((member) => PRIMER_CLASS_IDS.includes(member.classId));
  const checked = weapons.sources.map((source) => source.checkedOn).sort();
  const coverage = { from: checked[0]!, to: checked.at(-1)! };
  const used = (measures: readonly string[]) => {
    const ids = new Set(
      members.flatMap((member) =>
        member.measures.filter((m) => measures.includes(m.id)).flatMap((m) => m.sources.map((source) => source.id)),
      ),
    );
    return weapons.sources.filter((source) => ids.has(source.id));
  };
  const bandSources = [
    ...new Set(
      bands
        .filter(hasBand)
        .flatMap((band) => [band.slowest, band.fastest, band.longest].map((end) => end.figure.source)),
    ),
  ];
  const seen = new Set<TermId>();

  return create(
    "div",
    "flight",
    create(
      "p",
      "",
      ...withTerms(
        "How the weapon classes differ in published range and speed, and in the time those figures give over a " +
          "distance. This is background for thinking about how a warning system is designed. It describes types of " +
          "weapon, with no places and no particular flights, and it isn’t advice about any alert.",
        seen,
      ),
    ),
    rangeChart(rangeRows(weapons, publishedFigures), used(["range"]), coverage),
    timeChart(bands, timeRows(bands), bandSources, coverage),
    budgetChart(bands, bandSources, coverage),
    profileChart(profilePeriods, coverage),
    create("h3", "", "Behind each class’s band"),
    create("div", "flight-classes", ...bands.map(classFacts)),
    create(
      "p",
      "",
      "“Mixed” is a way of reporting, not a type of weapon, so it has no range, speed or band.",
    ),
    create(
      "p",
      "",
      "For reported intercept rates by class, see the ",
      link("#defense", "Defense tab"),
      "; for time under air-raid alert, which the alert data doesn’t split by weapon class, see the ",
      link("#alerts", "Alerts tab"),
      ".",
    ),
  );
}
