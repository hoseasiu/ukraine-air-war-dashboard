import { readFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";
import { licenseNotices } from "./licenses.ts";
import { parseAlertMonthly, parseBoundaries } from "./src/alerts/alertData.ts";
import { parseAnnotations } from "./src/annotations/annotationData.ts";
import { parseAreas, parseBuildInfo, parseWeaponClasses } from "./src/buildData.ts";
import { parseOutcomes, parseRates } from "./src/defense/defenseData.ts";
import { panelEvents } from "./src/defense/eventWindowData.ts";
import { parseManifest, parseReconciliation, parseTaxonomy } from "./src/methods/methodsData.ts";
import { parseWeapons } from "./src/weapons/weaponData.ts";
import { classBands, parseProfiles, parsePublishedFigures } from "./src/flight/flightData.ts";
import { parseProfilePeriods } from "./src/flight/profilePeriods.ts";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

/** Stops the build if the data files the site imports don't match what it expects. */
function checkBuildData(): Plugin {
  return {
    name: "check-build-data",
    buildStart() {
      parseBuildInfo(JSON.parse(read("../data/processed/build_info.json")));
      parseManifest(JSON.parse(read("../data/processed/manifest.json")));
      const taxonomy = parseTaxonomy(
        read("../data/reference/weapon_classes.csv"),
        read("../data/reference/model_classes.csv"),
      );
      parseReconciliation(JSON.parse(read("../data/processed/strike_reconciliation.json")), taxonomy);
      parseWeaponClasses(read("../data/reference/weapon_classes.csv"));
      // Each weapon figure and statement must be cited or marked unknown.
      const weapons = parseWeapons(
        read("../data/reference/weapon_members.csv"),
        read("../data/reference/weapon_figures.csv"),
        read("../data/reference/weapon_sources.csv"),
      );
      // The range and speed page: a cited profile for every class, and bands that line up with the figures.
      parseProfiles(read("../data/reference/weapon_profiles.csv"), weapons);
      classBands(weapons, parsePublishedFigures(read("../data/reference/weapon_figures.csv")));
      // Each reported Shahed-type altitude and dive angle by period is cited or marked unknown (#153).
      parseProfilePeriods(read("../data/reference/weapon_profile_periods.csv"), weapons);
      const areas = parseAreas(read("../data/reference/oblasts.csv"));
      parseAlertMonthly(JSON.parse(read("../data/processed/alert_hours_monthly.json")), areas);
      parseBoundaries(read("../data/reference/ukraine_admin1.geojson"), areas);
      // Each also runs the tab A checks on its table.
      parseOutcomes(JSON.parse(read("../data/processed/nights.json")));
      parseRates(JSON.parse(read("../data/processed/monthly_by_class.json")));
      // The before/after panels' events must be verified, approved and cited.
      panelEvents(parseAnnotations(read("../data/reference/annotations.csv")));
    },
  };
}

export default defineConfig({
  // Relative asset URLs work under any GitHub Pages project subpath.
  // This relies on hash routing: every page is served by the one index.html.
  base: "./",
  plugins: [checkBuildData(), licenseNotices()],
  // The bundled libraries' licenses, which minifying strips from the code.
  build: { license: { fileName: "third-party-licenses.txt" } },
  server: {
    // The only folders readable by the dev server besides site/. Never data/raw/.
    fs: { allow: [".", "../data/processed", "../data/reference"] },
  },
});
