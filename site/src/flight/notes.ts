/** Wording and the source line that the two charts share. */
import { formatDate } from "../data.ts";
import { citations, link } from "../weapons/citations.ts";
import { primerHash, type WeaponSource } from "../weapons/weaponData.ts";

/** Both charts' subtitle (#88, AGENTS.md rule 7). */
export const WARNING_CAVEAT =
  "Nominal published figures, for analysis and design. Real flight paths aren’t straight lines, and real warning " +
  "time also depends on detection and alert delays.";

export function sourceLine(sources: readonly WeaponSource[]): HTMLElement {
  const checked = [...new Set(sources.map((source) => source.checkedOn))].sort();
  const element = document.createElement("p");
  element.append(
    "Weapon reference tables, also shown on the ",
    link(primerHash(), "Weapon classes"),
    ` page. Published estimates and claims, pages checked ${checked.map(formatDate).join(" and ")}: `,
    citations(sources),
    ".",
  );
  return element;
}
