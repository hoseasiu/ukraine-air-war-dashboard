# License for the files in this folder

## Derived from Kaggle: CC BY-NC-SA 4.0

Files here that are derived from the strike data are adapted from [Massive Missile Attacks on Ukraine](https://www.kaggle.com/datasets/piterfm/massive-missile-attacks-on-ukraine) by Petro Ivaniuk, and are licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). You must give credit, note your changes, use them only for noncommercial purposes, and share adaptations under the same license.

**Changes made:** `manifest.json` and `build_info.json` hold only facts about the source files (names, row counts, sizes, checksums) and the latest report end date. They contain no rows from the dataset.

`nights.json`, `monthly_by_class.json` and `strike_reconciliation.json` are adapted from `missile_attacks_daily.csv`, so this license covers them. **Changes made:** raw model names are grouped into our [weapon classes](../reference/README.md#weapon-classes); only national military reports in counted classes are used; counts are added by attack night (the date a report ends, without daytime reports) and by month; unpublished and blank counts are treated as unknown; by month we also add up the launches in daytime reports and count the rows with no time of day; destroyed counts use only rows where both counts are usable; we added massive-night labels, intercept rates and data-quality flags; and launch places are listed as reported, apart from one Cyrillic letter replaced with the Latin letter it resembles. The reconciliation file totals the rows used and left out. Details: [columns](../README.md#strike-tables). Describe each new table's changes here when it's added.

`launch_flight_times.json` is also adapted from `missile_attacks_daily.csv`, so this license covers it. **Changes made:** `launch_place` text is split into places and matched to our [launch-area table](../reference/launch_areas.md); counted-class models are grouped into our weapon classes; each pair of class and launch area is listed once, with no counts, and no dates beyond the file's first and last day. We added straight-line distances to each oblast and nominal times from published weapon speeds ([columns](../README.md#launch-area-flight-times)). The distances use the Ukrainian boundaries of State Scientific Production Enterprise "Kartographia", via OCHA ([CC BY-IGO](https://creativecommons.org/licenses/by/3.0/igo/legalcode), no endorsement implied), [Natural Earth](https://www.naturalearthdata.com/) outlines (public domain) and [Wikidata](https://www.wikidata.org/) points (CC0).

## Weather and moonlight: CC BY 4.0

`night_conditions.json` uses no rows from the Kaggle dataset, only the first and last dates it covers. [Weather data by Open-Meteo.com](https://open-meteo.com/), under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), giving ERA5 from the [Copernicus Climate Change Service](https://doi.org/10.24381/cds.adbb2d47). Generated using Copernicus Climate Change Service information 2026. Neither the European Commission nor ECMWF is responsible for any use of it. **Changes made:** hourly values at three points are reduced to one a night, and computed moon illumination is added ([columns](../README.md#night-conditions)). Anything that joins it with Kaggle-derived data is also covered by CC BY-NC-SA 4.0 above.

## Alert data: MIT

`alert_hours_monthly.json`, `alert_daily.json` and `alert_volunteer_monthly.json` are made from the [Ukrainian air-raid sirens dataset](https://github.com/Vadimkin/ukrainian-air-raid-sirens-dataset) and use no Kaggle data. **Changes made:** for the first two, only the official English file is used; exact duplicate rows, hromada-level rows, Luhansk, Crimea and Sevastopol are left out; alerts are averaged over each oblast's raions and totaled by Kyiv-time day and month from April 2022 through Aug 28, 2026, with the monthly hours from 08:00 to 18:00 given separately ([columns](../README.md#alert-tables)). `alert_volunteer_monthly.json` is made from the volunteer English file at a later commit (collected by eTryvoga volunteers): each area's alerts are merged and totaled by Kyiv-time month for September to November 2026, and Luhansk, Crimea, Sevastopol, Donetsk and Dnipropetrovsk are left out. `manifest.json` only describes the source files. Anything that joins these tables with Kaggle-derived data is also covered by CC BY-NC-SA 4.0 above, and keeps this notice:

```text
MIT License

Copyright (c) 2022 Vadym Klymenko

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
