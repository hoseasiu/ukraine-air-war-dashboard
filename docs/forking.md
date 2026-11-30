# Forking guide

How to start a project from this repo. Read the [license limits](#license-limits) first: they can rule out some projects.

## License limits

This is a summary. [LICENSING.md](../LICENSING.md) says which terms cover which files, and it isn't legal advice.

- **Strike data is noncommercial and share-alike** ([CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)). That covers the tables built from it, tables that join it with other data, and charts or tables on a site that show it. Credit Petro Ivaniuk, say what you changed and use the same license. `data/reference/model_classes.csv` and `weapon_members.csv` carry it too. A commercial project can't use any of these under that license.
- **Alert tables** are under the upstream dataset's MIT license. Keep its notice.
- **Map boundaries** are CC BY-IGO. Show the credit with every map.
- **Code** is MIT. **Writing and drawings** are CC BY 4.0: credit "Hosea Siu, The Air War, in Data", link to this repo and say what you changed. Keep that credit in `site/licenses.ts`, which becomes the site's `licenses.txt`.
- **The font** is under the SIL Open Font License.

## Make your copy

Fork the repo on GitHub, or clone it and push it somewhere new. GitHub may ask you to enable Actions on a fork before any workflow runs.

[AGENTS.md](../AGENTS.md) holds the rules for coding agents, and its hard rules are meant for forks too: show the electronic-warfare caveat and the missile-restriction flag, treat unknown as unknown, and build nothing that could work as live targeting or warning information. [docs/maintaining.md](maintaining.md) is about the upstream repo only. Delete it if you like.

## Run it without the raw files

The built tables in `data/processed/` are committed, so you don't need a Kaggle account to run the site or most tests. You need [uv](https://docs.astral.sh/uv/) with Python 3.12, and Node 22.12 or later.

From the repo root, check the Python side. The tests that need raw files are skipped, and `-rs` lists them:

```powershell
uv run ruff check .
```

```powershell
uv run pytest -rs
```

Then the site:

```powershell
cd site
```

```powershell
npm ci
```

```powershell
npm run typecheck
```

```powershell
npm test
```

```powershell
npm run build
```

```powershell
npm run dev
```

## Rebuild the data

You need two CSVs from the [Kaggle dataset](https://www.kaggle.com/datasets/piterfm/massive-missile-attacks-on-ukraine), which needs a login, in `data/raw/`. The build downloads the alert files from a pinned commit. See [data/README.md](../data/README.md#current-raw-files). From the repo root:

```powershell
uv run python -m pipeline
```

```powershell
uv run pytest -rs
```

With all four raw files in place, no test should be skipped. Never commit anything in `data/raw/`.

## Refresh to newer data

**Strike data.** Replace the two Kaggle CSVs and rebuild. The snapshot date and the site's date ranges follow the data. The build stops, on purpose, at anything it can't safely sort. For example:

| The build stops on | What to do |
|---|---|
| A `model` string with no class | Add it to `data/reference/model_classes.csv`, then run `uv run pipeline/audit/weapon_classes.py`. |
| A source account it doesn't know | Decide whether it reports nationally, then list it in `pipeline/strikes.py`. |
| A new `status_data` value, an unreadable time or count, or a `hidden` row before Aug 11, 2026 | Read the rows. A change like this can alter what the figures mean. |
| A launch place that isn't plain English text | Check it, and see how `pipeline/strikes.py` handles the known case. |
| Site data and fonts over 2 MB | See `pipeline/budget.py`. |

**Alert data** moves only when you move it:

1. Change the commit and both checksums in `pipeline/sources.py`, and the table in `data/README.md`. Delete the old alert files in `data/raw/`.
2. To change where alert figures end, change `LAST_DAY` in `pipeline/alerts.py`. The build stops if the new file doesn't reach past it. That doesn't show the last days are complete: rerun `uv run pipeline/audit/alerts.py` and read the [alerts audit](data-audit.md#alerts-ukrainian-air-raid-sirens-dataset). The current file has largely missing days around the start of September 2026.

**Text to check by hand.** Some statements describe the current files and don't update themselves. The known gaps in `site/src/methods/methodsPage.ts` and the notes in [data-audit.md](data-audit.md), [data/README.md](../data/README.md) and `AGENTS.md` are the main ones. Review the guided captions too, and add a changelog entry in `site/src/methods/changelog.ts`.

**What the tests expect.** Tests read where the data ends from the built tables, so later or somewhat earlier end dates shouldn't fail them. Some tests do check facts in the current history, such as particular nights and months with missing counts. If upstream revises those, or you cut the data well before the current end, such a test can fail. Check whether the data really changed before you change the test. Fixed rules, such as the Aug 11, 2026 restriction and missile intercept rates ending after July 2026, are written into the tests on purpose.

## Where to add things

| To add | Start here |
|---|---|
| A raw column | `pipeline/columns.py`, the only place raw columns are renamed. |
| A processed table | Build it in `pipeline/`, add it to the outputs in `pipeline/build.py`, import it in `site/src/data.ts` with a parser that rejects bad data, and run that parser in `site/vite.config.ts`. Describe it in `data/README.md` and `data/processed/LICENSE.md`. |
| A new data source | Also add a row to `LICENSING.md` and a notice in `site/licenses.ts`. |
| A reference file the site imports | List it in `SITE_REFERENCE_FILES` in `pipeline/budget.py`. |
| A chart | Draw it through `chartFrame()` (`site/src/chart/chartFrame.ts`), which works out the data-quality badges. Add a row to `site/src/methods/traces.ts`. |
| A page | Add it to `PAGES` in `site/src/pages.ts`. |
| A new caveat | `site/src/chart/flags.ts`. |

The [site notes in AGENTS.md](../AGENTS.md#site-notes) cover the rest.

## Checks that stop a build

- **Data build:** the cases in the table above, and totals that don't reconcile with the raw rows.
- **`npm run build`:** built tables or reference files that fail their checks, such as a missing area or month, an uncited weapon figure or an unapproved before/after event. The full list is in the [commands table](../AGENTS.md#commands).
- **CI:** `.github/workflows/pipeline.yml` and `site.yml` run the lint, tests, type check and build.

These protect the caveats and the sources. If one gets in your way, work out what it's guarding before you loosen it.

## Removing features

You can drop what your project doesn't need, but none of these is a single-folder delete. Expect the type check to point at what's left to change, and also update the tests, `traces.ts`, the Data & Methods page and the checks in `vite.config.ts`.

| Feature | Also used by |
|---|---|
| Guided mode (`site/src/guided/`) | `main.ts` runs it, and Data & Methods takes its headline numbers from `guided/headlineData.ts`. |
| Weapon primer (`site/src/weapons/`) | The range and speed page, the chart frame, class keys, the filters, `main.ts`, `data.ts`, `pages.ts` and Data & Methods. This is the most connected of the three. |
| Range and speed page (`site/src/flight/`) | `data.ts` and `pages.ts`. It depends on the primer's weapon tables. |

These rows list what imports each folder today. Nobody has tried removing them.

## Publish your site

1. Set your name, repository, address and citation author in `site/src/siteConfig.ts`.
2. Change the heading, title and description in `site/index.html`, and decide what its preview note should say. Data & Methods has a sentence that refers to that note.
3. In `.github/workflows/deploy.yml`, replace `hoseasiu/ukraine-air-war-dashboard` with your `owner/repo`. Then set GitHub Pages to deploy from GitHub Actions. After that, pushes to `main` that change the site or its data publish it.
4. Keep the credits and data notices in the built `licenses.txt`, and the noncommercial terms above.

The dependency-graph workflow is for the upstream issue tracker. It doesn't run in a fork, and you can delete it with `.github/scripts/`. If you do, also remove its test step from `.github/workflows/pipeline.yml`.
