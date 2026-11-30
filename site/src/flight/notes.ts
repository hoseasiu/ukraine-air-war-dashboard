/** Wording and the source that the page's charts share. */
import type { ChartSource } from "../chart/sourceData.ts";
import { formatDate } from "../data.ts";
import { link } from "../weapons/citations.ts";
import { primerHash, type WeaponSource } from "../weapons/weaponData.ts";

/** Both charts' subtitle (#88, AGENTS.md rule 7). */
export const WARNING_CAVEAT =
  "Nominal published figures, for analysis and design. Real flight paths aren’t straight lines, and real warning " +
  "time also depends on detection and alert delays.";

export function weaponSource(sources: readonly WeaponSource[]): ChartSource {
  const checked = [...new Set(sources.map((source) => source.checkedOn))].sort();
  return {
    kind: "weapon_figures",
    asOf: checked.at(-1)!,
    credit() {
      const intro = document.createElement("p");
      intro.append(
        "Weapon reference tables, also shown on the ",
        link(primerHash(), "Weapon classes"),
        ` page. Published estimates and claims, pages checked ${checked.map(formatDate).join(" and ")}:`,
      );
      const list = document.createElement("ul");
      for (const source of sources) {
        const item = document.createElement("li");
        item.append(link(source.url, `${source.publisher.split(",")[0]}: ${source.title}`));
        list.append(item);
      }
      const element = document.createElement("div");
      element.append(intro, list);
      return element;
    },
  };
}
