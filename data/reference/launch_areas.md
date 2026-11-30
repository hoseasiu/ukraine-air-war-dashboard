# Launch areas

From [#93](https://github.com/hoseasiu/ukraine-air-war-dashboard/issues/93), built Nov 30, 2026 from the Kaggle files dated Nov 21. It says **what and where** each reported launch place is, so that [#94](https://github.com/hoseasiu/ukraine-air-war-dashboard/issues/94) can work out nominal distances. It doesn't divide launch counts among places: rows that list several places hold most launches, so there are no counts by launch area ([data audit, A3](../../docs/data-audit.md#a3-launch-areas)). The [launch-area flight-time table](../README.md#launch-area-flight-times) (#94) is built from it, and the site's launch-areas page shows that table.

The owner chose how seas, directions and aircraft bases are handled (Nov 30, 2026, [plan §11](../../docs/plan.md#11-decisions)). The coding agent chose the kinds, the places and the sources; the owner hasn't reviewed the rows one by one.

## The table

`launch_areas.csv` has one row per raw token. A token is a piece of a `launch_place` cell after splitting on " and " and trimming spaces, which is only a heuristic. Tokens are matched exactly, so a misspelling or a Cyrillic look-alike letter gets its own row.

| Column | Meaning |
|---|---|
| `token` | The raw text, exactly. |
| `place` | What it names, in English. |
| `kind` | `settlement`, `air_base`, `cape`, `test_range`, `region` (oblast or krai), `country`, `sea`, `sea_coast`, `direction`, `two_areas` (a sea with a base or region, not saying which) or `ambiguous` (two places share the name). |
| `country` | `UA`, `RU` or `BY`, by internationally recognized borders. Blank when unplaced. |
| `area_iso` | For a region or country: its ISO 3166 code, or codes separated by `;`. |
| `lat`, `lon` | For a point: the source's coordinates, rounded to 0.01° (about 1 km). |
| `precision` | `point`, `region` or `unplaced`. |
| `origin_use` | `reported`: can stand for the reported launch area. `unknown`: an aircraft base, which may be where the carrier took off rather than where it launched. `none`: unplaced. |
| `location_source` | A link for every placed row: the Wikidata item for a point, the ISO code list for a region. |
| `note` | Why a row is unplaced or its origin is unknown, and any reading the agent made. |

On the Nov 21 files: 71 tokens. 28 are points (2,391 uses), 26 are regions (3,128 uses) and 17 are unplaced (393 uses). A use is one token in one row, so a row listing three places counts three times; these aren't launches.

A point is where the source puts the place, not a launch point. A settlement or air base covers ground around it, and the data don't say where in a region a launch was. The flight-time table reports ranges, not one figure per place.

## Rules

- **Seas and compass directions are unplaced** (owner, #93). That includes a sea near a named town ("Black Sea, Novorossiysk"), the "eastern coast of Sea of Azov" and the misspelled "Bleak Sea". Directions ("north", "south-east") name no reference place.
- **Aircraft bases have origin `unknown` by default** (owner, #93). A place gets `unknown` when it is, or may stand for, an air base and its rows name the aircraft in `carrier`: Engels-2, Olenya, Olenegorsk, Savasleyka, Shaykovka, Soltsy-2, Morozovsk and Melitopol. They keep their point, and #94 leaves them out of distances and lists them. Changing one to `reported` needs evidence for that place and weapon, with its source.
- Other places with an air base, whose rows name no aircraft (drone rows at Belbek, Shatalovo, Seshcha, Millerovo, Primorsko-Akhtarsk and Yeysk), are `reported`. A ground-launched drone starts where it's launched.
- `carrier` belongs to a whole row, so a row naming several places can pin an aircraft on a ground-launch site. The notes say where the agent read it that way (Chauda, Dzhankoi, Sevastopol).
- **Regions** are placed by ISO 3166-2 code, not an outline. The Ukrainian ones match the [gazetteer](gazetteer.md) and its boundary file. Outlines of Russian regions and Belarus are in `launch_regions.geojson`, from [Natural Earth](../README.md#launch-region-outlines) (owner, #94).
- "Crimea" is the peninsula, `UA-43;UA-40`, since the data also write "Sevastopol, Crimea". The gazetteer's alias for `affected region` maps "Crimea" to UA-43 alone.
- "Hvardiiske" alone is unplaced: settlements in Crimea and in Zaporizhzhia oblast share the name, and its one row doesn't say which. "Hvardiiske, Crimea" is placed.
- "Belgorod" alone is the city, since the data write the region as "Belgorod oblast".
- Distances from a region that contains or touches the target oblast have a lower bound of zero. The flight-time table keeps the 0, and the site shows such a pair only as "up to" (owner, #94).

## Sources

Points come from [Wikidata](https://www.wikidata.org/) items (coordinate location, P625), read on Nov 30, 2026 through its API. Wikidata's data is [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Two items give coarse coordinates, which the notes state: Kapustin Yar (0.01°) and Belgorod (0.1°). Region codes are from [ISO 3166-2](https://www.iso.org/obp/ui/#search), codes only.

The agent didn't check the coordinates against a second source, and Wikidata can be edited by anyone.

## Check after a change or a data refresh

```powershell
uv run pipeline/audit/launch_areas.py
```

It needs `data/raw/`. It fails if a token has no row or more than one, if a row's token isn't in the daily file, or if a point whose rows name a carrier is `reported` without a note about the carrier. It prints the counts above and the carriers at each `unknown` place.

The pipeline (`uv run python -m pipeline`) stops on a new token, and `uv run pytest` checks the table's columns, sources and rules without raw data.
