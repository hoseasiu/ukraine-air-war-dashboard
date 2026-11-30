/** Numbered citations and the Wikipedia-only label, shared by the primer and the range and flight-time page. */
import { citationNumbers } from "./citationNumbers.ts";
import { wikipediaOnly, type WeaponSource } from "./weaponData.ts";

type Content = Node | string;

function span(className: string, ...content: Content[]): HTMLElement {
  const element = document.createElement("span");
  element.className = className;
  element.append(...content);
  return element;
}

export function link(url: string, ...content: Content[]): HTMLAnchorElement {
  const a = document.createElement("a");
  a.href = url;
  a.append(...content);
  return a;
}

export const hidden = (text: string) => span("visually-hidden", text);

const shortName = (source: WeaponSource) => source.publisher.split(",")[0]!;

export interface CitationBlock {
  /** A numbered link to each cited page. Call in the order the markers appear. */
  markers(sources: readonly WeaponSource[]): HTMLElement;
  /** The block's numbered source list, or nothing if it cites nothing. Call after every marker. */
  list(name: string): HTMLElement[];
}

let listCount = 0;

/**
 * Numbered citations for one block, such as a weapon (#112). A marker links
 * straight to its page, since a plain in-page link would be read as a route. The
 * publisher and title follow its number for screen readers.
 */
export function citationBlock(): CitationBlock {
  const numbers = citationNumbers<WeaponSource>();
  const title = (source: WeaponSource) => `${shortName(source)}: ${source.title}`;
  return {
    markers(sources) {
      // Numbered first, then shown from the lowest number up, so a pair never reads "[2] [1]".
      const numbered = sources.map((source) => ({ source, number: numbers.numberOf(source) }));
      return span(
        "citations",
        ...numbered
          .sort((a, b) => a.number - b.number)
          .map(({ source, number }) => {
            const marker = link(source.url, `[${number}]`, hidden(` ${title(source)}`));
            marker.className = "citation-marker";
            return marker;
          }),
      );
    },
    list(name) {
      const cited = numbers.list();
      if (!cited.length) return [];
      const heading = document.createElement("p");
      heading.id = `source-list-${++listCount}`;
      heading.textContent = `Sources for ${name}`;
      const items = document.createElement("ol");
      items.setAttribute("aria-labelledby", heading.id);
      for (const source of cited) {
        const item = document.createElement("li");
        item.append(link(source.url, title(source)));
        items.append(item);
      }
      const element = document.createElement("div");
      element.className = "source-list";
      element.append(heading, items);
      return [element];
    },
  };
}

/** Said in words, so it doesn't rest on a symbol (owner, #86). */
export function mark(sources: readonly WeaponSource[]): Content[] {
  return wikipediaOnly(sources) ? [" ", span("wikipedia-only", "Wikipedia only")] : [];
}
