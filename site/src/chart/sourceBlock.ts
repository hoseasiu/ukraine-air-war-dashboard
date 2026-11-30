/** Draws the source chips and the fold that holds the full credits (#101). */
import { chipText, type ChartSource } from "./sourceData.ts";

export interface SourceBlock {
  /** The chips, always visible. */
  chips: HTMLUListElement;
  /** The full credits and links, collapsed. */
  credits: HTMLDetailsElement;
}

/** `of` says what these are the sources of, so a screen reader can tell one fold from another. */
export function sourceBlock(sources: readonly ChartSource[], of: string): SourceBlock {
  const chips = document.createElement("ul");
  chips.className = "source-chips";
  chips.setAttribute("aria-label", "Source types");
  for (const source of sources) {
    const item = document.createElement("li");
    item.textContent = chipText(source);
    chips.append(item);
  }

  const credits = document.createElement("details");
  credits.className = "source-credits";
  const summary = document.createElement("summary");
  const name = document.createElement("span");
  name.className = "visually-hidden";
  name.textContent = `: ${of}`;
  summary.append("Sources and links", name);
  credits.append(summary, ...sources.map((source) => source.credit()));
  return { chips, credits };
}
