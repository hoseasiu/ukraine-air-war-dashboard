import { dataNotes } from "./chart/dataNotes.ts";
import { alertAreas, buildInfo, formatDate } from "./data.ts";
import { FILTERS_CHANGED, filterControls, filterNotes } from "./filters/controls.ts";
import {
  defaultFilters,
  filterSearch,
  FIRST_MONTH,
  parseFilters,
  type FilterBounds,
  type Filters,
} from "./filters/state.ts";
import { createGuidedMode, FIRST_STOP_HASH, parseStopHash } from "./guided/engine.ts";
import { PAGES, type Page } from "./pages.ts";
import { installShortcutSheet } from "./shortcuts/shortcutSheet.ts";
import { installPatterns } from "./theme/marks.ts";
import { primerCard, primerHash } from "./weapons/weaponData.ts";
import { SITE_CONFIG } from "./siteConfig.ts";
import "./styles.css";

const SITE_TITLE = SITE_CONFIG.title;

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`index.html has no #${id}`);
  return found as T;
}

const navTabs = element("nav-list");
const navActions = element("nav-actions");
const main = element("main");

const snapshot = element<HTMLTimeElement>("snapshot-date");
snapshot.dateTime = buildInfo.snapshotDate;
snapshot.textContent = formatDate(buildInfo.snapshotDate);

function navLink(hash: string, text: string, list: HTMLElement = navTabs): HTMLAnchorElement {
  const link = document.createElement("a");
  link.href = hash;
  link.textContent = text;
  const item = document.createElement("li");
  item.append(link);
  list.append(item);
  return link;
}

const links = new Map<Page, HTMLAnchorElement>(
  PAGES.map((page, i) => {
    const link = navLink(`#${page.id}`, page.nav);
    // The first reference page starts the second group of tabs (styles.css).
    if (page.group === "reference" && PAGES[i - 1]?.group === "data") link.parentElement!.className = "nav-group-start";
    return [page, link];
  }),
);
// Guided mode sits apart from the tabs, so it reads as a way in, not a tab.
const guidedLink = navLink(FIRST_STOP_HASH, "Guided mode", navActions);
guidedLink.parentElement!.className = "nav-primary";
const guided = createGuidedMode(main);

const filterBounds: FilterBounds = {
  firstMonth: FIRST_MONTH,
  lastMonth: buildInfo.snapshotDate.slice(0, 7),
  oblastIds: alertAreas.filter((area) => area.inAlertTotals).map((area) => area.id),
};

const readFilters = () => parseFilters(window.location.search, filterBounds);

/** Replaces the history entry, so Back doesn't step through every filter change. */
function writeFilters(filters: Filters): void {
  const { pathname, search, hash } = window.location;
  window.history.replaceState(window.history.state, "", pathname + filterSearch(filters, filterBounds, search) + hash);
}

// Routes are URL hashes, so static hosting needs no rewrite rules. Following a
// hash link keeps the query string, which holds the filters.
function currentPage(): Page {
  // A weapon class's card has its own route on the primer, such as #weapons-cruise.
  const hash = primerCard(window.location.hash) ? primerHash() : window.location.hash;
  const id = hash.slice(1);
  return PAGES.find((page) => page.id === id) ?? PAGES[0];
}

function markCurrent(current: HTMLAnchorElement): void {
  for (const link of [...links.values(), guidedLink]) {
    if (link === current) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  showCurrentTab();
}

/**
 * On narrow screens the tabs scroll sideways (styles.css). Brings one fully into view,
 * clear of the faded right edge, without scrolling the page. The browser does this on
 * focus only for a tab that is wholly out of sight.
 */
function showTab(link: Element): void {
  const strip = navTabs.getBoundingClientRect();
  const tab = link.getBoundingClientRect();
  const fade = parseFloat(getComputedStyle(navTabs).getPropertyValue("--space-4"));
  if (tab.left < strip.left || tab.right > strip.right - fade) {
    navTabs.scrollLeft += tab.left - strip.left - (strip.width - tab.width) / 2;
  }
}

function showCurrentTab(): void {
  const current = navTabs.querySelector("[aria-current]");
  if (current) showTab(current);
}

navTabs.addEventListener("focusin", (event) => showTab(event.target as Element));

// The font changes the tabs' widths when it arrives.
void document.fonts.ready.then(showCurrentTab);

function render(): void {
  const stop = parseStopHash(window.location.hash);
  if (stop !== null) {
    markCurrent(guidedLink);
    document.title = `${guided.show(stop)} · ${SITE_TITLE}`;
    return;
  }

  const page = currentPage();
  markCurrent(links.get(page)!);
  const heading = document.createElement("h2");
  heading.textContent = page.heading;
  heading.tabIndex = -1;
  main.replaceChildren(heading);

  const content = document.createElement("div");
  const notes = dataNotes(content);
  let controls: HTMLElement | undefined;
  const draw = () => {
    // A redraw empties the page for a moment, so hold the reader's place.
    const place = window.scrollY;
    content.style.minHeight = `${content.offsetHeight}px`;
    content.replaceChildren();
    page.render(content, readFilters(), setFilters);
    notes.refresh();
    // After the charts have drawn themselves at their new width.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        content.style.minHeight = "";
      }),
    );
    window.scrollTo(0, place);
  };
  /** A change made from a chart: the controls have to show it too. */
  const setFilters = (change: Partial<Filters>) => {
    writeFilters({ ...readFilters(), ...change });
    controls?.dispatchEvent(new Event(FILTERS_CHANGED));
    draw();
  };
  if (page.filters) {
    // Only the content is redrawn on a change, so focus stays on the control.
    const update = (filters: Filters) => {
      writeFilters(filters);
      draw();
    };
    controls = filterControls({
      bounds: filterBounds,
      oblasts: page.filters.oblasts ?? false,
      read: readFilters,
      write: update,
      reset: () => update(defaultFilters(filterBounds)),
    });
    main.append(controls, filterNotes(page.filters.notes));
  }
  // Only the chart tabs, which take filters, get the strip. Data & Methods writes the notes out itself.
  if (page.filters) main.append(notes.element);
  main.append(content);
  draw();
  document.title = `${page.heading} · ${SITE_TITLE}`;
}

// A plain "#main" link would be read as a route, so move focus by hand.
element("skip-link").addEventListener("click", (event) => {
  event.preventDefault();
  main.focus();
});

// Before the router's listener, so the sheet has closed when the new page takes focus.
installShortcutSheet(document.querySelector("footer")!);

window.addEventListener("hashchange", () => {
  const wasGuided = main.querySelector(".guided") !== null;
  render();
  // Tell keyboard and screen-reader users that the page changed. Between stops,
  // focus stays put and guided mode announces the new stop itself.
  if (!wasGuided || parseStopHash(window.location.hash) === null) {
    main.querySelector("h2")?.focus({ preventScroll: true });
  }
  window.scrollTo(0, 0);
  // Guided mode scrolls the body, which stops short of its controls (styles.css).
  document.body.scrollTo(0, 0);
  showRouteTarget();
});

/** Moves to the part of the page that the route names, if it names one. */
function showRouteTarget(): void {
  if (!primerCard(window.location.hash)) return;
  const target = main.querySelector<HTMLElement>(`[data-route="${window.location.hash}"]`);
  target?.scrollIntoView();
  target?.focus({ preventScroll: true });
}

installPatterns();
render();
showRouteTarget();
