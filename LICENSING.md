# Licensing

This repo mixes our own work with material from several data sources and one font, so one license doesn't cover everything. **Third-party material keeps its own terms wherever it appears.** This is a reading of the license terms, not legal advice.

## Our work

| What | License |
|---|---|
| Code: `pipeline/`, `tests/`, `site/` and `.github/` | [MIT](LICENSE) |
| Our writing: the Markdown docs, and the on-screen teaching text (definitions, discussion prompts, captions and explanations), including where it sits in code files | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Credit "Hosea Siu, The Air War, in Data", link to this repo and say what you changed. |
| `data/reference/annotations.csv`: our event labels, descriptions and notes | CC BY 4.0. The linked sources belong to their publishers. |
| `data/reference/weapon_classes.csv` | CC BY 4.0 |
| The weapon line drawings: the outlines in `site/src/weapons/drawings.ts` and as the built site draws them | CC BY 4.0, with the same credit as our writing. The rest of that file is MIT. They're our own: no image was traced or copied. [What each shape was drawn from](data/reference/weapons.md#drawings). |
| `data/reference/weapon_figures.csv`, `weapon_sources.csv`, `weapon_profiles.csv`, `weapon_profile_periods.csv`: our choice of weapon figures, our wording of flight profiles, notes and citations | CC BY 4.0. The figures are facts taken from the linked pages, which belong to their publishers. |

## Data from other sources

| Files | Terms |
|---|---|
| `site/src/theme/fonts/source-sans-3-latin-wght-normal.woff2` | **[SIL Open Font License 1.1](site/src/theme/fonts/OFL.txt)**, Copyright 2010–2023 Adobe, with Reserved Font Name "Source". Source Sans 3, latin subset, unmodified from the npm package `@fontsource-variable/source-sans-3` 5.3.1. |
| Files in `data/processed/` derived from the strike data | **CC BY-NC-SA 4.0** (noncommercial, share-alike). Adapted from [Massive Missile Attacks on Ukraine](https://www.kaggle.com/datasets/piterfm/massive-missile-attacks-on-ukraine) by Petro Ivaniuk. See [data/processed/LICENSE.md](data/processed/LICENSE.md). |
| `data/reference/model_classes.csv` | **CC BY-NC-SA 4.0**, from the same dataset: its `model` strings and quotes from its reference file, with our class assignments, components and notes added. |
| `data/processed/alert_hours_monthly.json`, `alert_daily.json`, `alert_volunteer_monthly.json` | **MIT, Copyright (c) 2022 Vadym Klymenko.** Made from the [Ukrainian air-raid sirens dataset](https://github.com/Vadimkin/ukrainian-air-raid-sirens-dataset). The full notice and our changes are in [data/processed/LICENSE.md](data/processed/LICENSE.md). |
| `data/reference/weapon_members.csv` | **CC BY-NC-SA 4.0**, to be safe: it copies `model` strings from the same dataset, with our names, roles, notes and citations added ([details](data/reference/weapons.md#license)). |
| `data/processed/night_conditions.json` | **[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).** [Weather data by Open-Meteo.com](https://open-meteo.com/), giving ERA5 from the [Copernicus Climate Change Service](https://doi.org/10.24381/cds.adbb2d47): generated using Copernicus Climate Change Service information 2026; neither the European Commission nor ECMWF is responsible for any use of it. We reduced hourly values to one a night and added computed moon illumination. Its date range comes from the strike data, and no other part of it. |
| `data/reference/weather_points.csv` | Our table. Coordinates come from [Wikidata](https://www.wikidata.org/) (CC0). |
| `data/reference/ukraine_admin1.geojson` | **[CC BY-IGO](https://creativecommons.org/licenses/by/3.0/igo/legalcode).** State Scientific Production Enterprise "Kartographia", via OCHA (COD-AB Ukraine v05, HDX). Simplified, with other properties dropped and rings rewound ([details](data/reference/gazetteer.md#processing)). No endorsement by either is implied. |
| `data/reference/launch_areas.csv` | Our table: the `token` column copies `launch_place` text from the strike dataset, so treat the table as **CC BY-NC-SA 4.0** to be safe. Its coordinates come from [Wikidata](https://www.wikidata.org/) ([CC0](https://creativecommons.org/publicdomain/zero/1.0/)) and its region codes from ISO 3166-2. Our kinds and notes are CC BY 4.0. |
| `data/reference/launch_regions.geojson` | **Public domain.** Made with [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) (Admin-1, 10m, v5.1.1), simplified, with only the Russian regions the data name and Belarus. `data/processed/launch_flight_times.json` is made with it, with the boundary file above and with the strike data, so treat that table as **CC BY-NC-SA 4.0**, with the CC BY-IGO boundary credit. |
| `data/reference/oblasts.csv`, `oblast_aliases.csv`, `raions.csv` | Our tables, which include place names, spellings or codes from the sources above: the alert files (MIT notice above), the boundary source (CC BY-IGO, credit above) and the strike dataset. Our additions are CC BY 4.0. To be safe, treat rows of `oblast_aliases.csv` seen only in the strike dataset (`seen_in` is `kaggle_affected_region`) as CC BY-NC-SA 4.0. |

Figures and quotations from these sources that appear in the docs, code or issues also stay under the sources' terms. Treat anything adapted from the strike data, including a chart or table on the built site, as noncommercial and share-alike.

## The built site

`npm run build` puts two files next to the site, linked from the footer:

- `licenses.txt`: the MIT license for our code, the terms for our writing, the map credit, the font license and the data notices ([how it's built](site/licenses.ts)).
- `third-party-licenses.txt`: the licenses of the JavaScript libraries, generated from what's actually bundled.

A new data source needs a row here and a notice in `licenses.txt`. Raw source files aren't in the repo ([setup](data/README.md)).
