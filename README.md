# The Air War, in Data

A starting point for projects in the **Build for Ukraine** class: an open data pipeline on Russia's missile and drone campaign against Ukraine, the tables it builds, and a static dashboard that shows what they hold and where they fall short. Fork it and build on it, within the [license terms](#license): the [forking guide](docs/forking.md) says how.

**[Open the dashboard](https://hoseasiu.github.io/ukraine-air-war-dashboard/)** (early preview)

**Status:** an early preview, so don't cite it yet. [CSV exports with a data dictionary and notebook](https://github.com/hoseasiu/ukraine-air-war-dashboard/issues/106) and [versioned releases](https://github.com/hoseasiu/ukraine-air-war-dashboard/issues/107) are planned but not built.

## What's here

- **Data:** [small JSON tables](data/README.md) of strikes by night and month and alert hours by oblast, with data-quality flags, plus [reference tables](data/reference/) for weapon classes and places.
- **Pipeline:** one command rebuilds the tables from the raw files, and stops on new values such as an unknown model string.
- **Dashboard:** tabs for attacks, air defense and air-raid alerts, pages on weapons, range and speed, reported launch areas, and data and methods, and a self-paced guided tour in 12 stops.

## Run it

The processed tables are committed, so the site runs without the raw files or a Kaggle login. With Node 22.12 or later, from the repo root:

```powershell
cd site
```

```powershell
npm ci
```

```powershell
npm run dev
```

To rebuild the data, see [data/README.md](data/README.md). All commands are in [AGENTS.md](AGENTS.md#commands).

This is a retrospective tool built on a frozen data snapshot. It shows no real-time data and must not be used for live warning or targeting.

## Reading the data

- Reported "destroyed" counts **include weapons lost to electronic warfare**. They are reported figures, not independently verified ones.
- Some missile figures, including ballistic and cruise, are unpublished from **Aug 11, 2026** ([data audit](docs/data-audit.md#ballistic-data-after-august-2026)). An unpublished count is unknown, not zero.
- Shahed-type counts **include decoys** and other drones, which can't be separated.
- The strike file in the current snapshot starts on **Sept 28, 2022**, not at the start of the full-scale invasion.

## Data sources

| Source | Used for | License |
|---|---|---|
| [Massive Missile Attacks on Ukraine](https://www.kaggle.com/datasets/piterfm/massive-missile-attacks-on-ukraine) (Petro Ivaniuk, Kaggle) | Launches and intercepts | [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) |
| [Ukrainian air raid sirens dataset](https://github.com/Vadimkin/ukrainian-air-raid-sirens-dataset) (Vadimkin) | Alert hours | MIT |
| [Ukraine administrative boundaries](https://data.humdata.org/dataset/cod-ab-ukr) (State Scientific Production Enterprise "Kartographia", via OCHA) | Map outlines, simplified | [CC BY-IGO](https://creativecommons.org/licenses/by/3.0/igo/legalcode) |
| [Natural Earth](https://www.naturalearthdata.com/) | Outlines of Russian regions and Belarus, for distances | Public domain |

Processed data derived from the Kaggle dataset may be shared only under CC BY-NC-SA 4.0: credit Petro Ivaniuk and link the dataset and license, say what was changed, keep use noncommercial and license adaptations the same way. See the [data audit](docs/data-audit.md).

Raw files aren't committed. See [data/README.md](data/README.md) to set them up.

## License

The code is [MIT](LICENSE) and our writing is CC BY 4.0. Material from the data sources keeps its own terms, some of them noncommercial, so read [LICENSING.md](LICENSING.md) before reusing anything.

## Stack

- **Data pipeline:** Python (pandas and DuckDB), run offline with one command, producing small precomputed files
- **Site:** Vite and TypeScript, Observable Plot and d3-geo; static, with no backend
- **Hosting:** [GitHub Pages](https://hoseasiu.github.io/ukraine-air-war-dashboard/), deployed from `main` by a [workflow](.github/workflows/deploy.yml)

## Plans

Work is tracked in [GitHub issues](https://github.com/hoseasiu/ukraine-air-war-dashboard/issues). The [build plan](docs/plan.md#9-build-plan) says what's next.

## Docs

- [docs/plan.md](docs/plan.md): the full spec and decision log
- [docs/data-audit.md](docs/data-audit.md): what the data can and can't support
- [docs/forking.md](docs/forking.md): how to start your own project from this repo
- [AGENTS.md](AGENTS.md): rules for coding sessions
- [docs/maintaining.md](docs/maintaining.md): sign-offs and process for this repo only
- [DEPENDENCIES.md](DEPENDENCIES.md): how issue dependencies work, and file-overlap risks
- [Dependency graph](https://github.com/hoseasiu/ukraine-air-war-dashboard/issues/152): generated issue showing what's blocked and what's ready
