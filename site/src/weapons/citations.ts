/** Citation links and the Wikipedia-only label, shared by the primer and the range and flight-time page. */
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

/**
 * Links to the cited pages, named by publisher. The page's title follows for
 * screen readers, and on screen where one publisher is cited twice.
 */
export function citations(sources: readonly WeaponSource[]): HTMLElement {
  const shortName = (source: WeaponSource) => source.publisher.split(",")[0]!;
  const names = sources.map(shortName);
  return span(
    "citations",
    ...sources.flatMap((source, index) => {
      const name = shortName(source);
      const repeated = names.indexOf(name) !== names.lastIndexOf(name);
      const title = repeated ? `: ${source.title}` : hidden(`: ${source.title}`);
      return [...(index ? [", "] : []), link(source.url, name, title)];
    }),
  );
}

/** Said in words, so it doesn't rest on a symbol (owner, #86). */
export function mark(sources: readonly WeaponSource[]): Content[] {
  return wikipediaOnly(sources) ? [" ", span("wikipedia-only", "Wikipedia only")] : [];
}
