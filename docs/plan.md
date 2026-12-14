# The Air War, in Data: Build Plan

> Repo copy of the planning note (Nov 25, 2026), with its purpose restated on Nov 29, 2026 (§11). This is the product spec; open work is tracked in GitHub issues. Record new decisions and open questions in §11.

A starting point for projects in the **Build for Ukraine** class: an open data pipeline on Russia's missile and drone campaign against Ukraine, the tables it builds, and a static dashboard that shows what they hold and where they fall short. Teams mainly **fork the code**. The dashboard has a **guided mode**, a self-paced tour of the data, and a **free-exploration mode**. It isn't built to be presented as a lecture.

This is the handoff spec for coding sessions. Phases in §9 have done-when criteria.

---

## 1. Goals and non-goals

**Goals**
- Give project teams a codebase they can fork and build on: one command builds the data, and the site shows how to use it.
- Package the data so it can be used without the site, with its caveats attached (planned, #106). Add new tables only when a project asks for them.
- Publish the data as versioned, dated releases that a team can pin (planned, #107).
- Give teams a grounded, quantitative picture of the air war: how big it is, how it has changed, how well defenses work, and what it costs civilians in time under alert.
- Teach data literacy along the way: where these numbers come from, what "destroyed" means, and what the public data can't tell you.

**Non-goals (v1)**
- No trajectory reconstruction or approach-corridor analysis (question family C).
- No impact or civilian-harm analysis (family D, which needs ACLED).
- No cost-exchange or forecasting (family F).
- No live data. v1 uses a frozen snapshot.
- No Ukrainian translation. English only for now.
- Not tied to specific 3.0 challenges yet. Discussion prompts stay generic.

**Audience:** teams working on a range of projects in an engineering-heavy, project-based class (MIT and Ukrainian-partner students), with mixed backgrounds. They're comfortable with charts but not necessarily with defense terminology, so define terms such as cruise vs. ballistic, Shahed-type, and decoy in place.

---

## 2. Questions the dashboard answers

### A. Scale and rhythm of attacks
- A1. How has monthly launch volume changed for each weapon class since Sept 28, 2022?
- A2. Are salvos getting bigger, or just more frequent? What separates an ordinary night from a "massive" one?
- A3. What does a massive combined strike consist of?
- A4. Is there a rhythm: day of week, gaps between massive strikes, seasonal build-ups such as pre-winter energy campaigns?
- A5. What share of drones are decoys (Gerbera and similar) or jet-powered, and how has that changed? ***Dropped from v1** (#5): the data can't separate decoys, and covers jet drones for only about three months.*

### B. Air defense performance
- B1. How has the reported intercept rate for each weapon class changed over time?
- B2. Saturation: do larger or more mixed salvos let more weapons through?
- B3. Did intercept rates shift around notable events, such as the March 2025 US aid pause? Present this descriptively, not as a causal claim.

### E. Civilian burden from alerts
- E1. How many hours per month is each oblast under alert? This is shown as a map with a month slider.
- E2. What does life under alerts look like in a frontline oblast, Kyiv and a western oblast, side by side?
- E3. How does attack intensity (launches) relate to alert burden over time?

---

## 3. Data sources

| Source                                                                                                        | Used for                             | Access                                                                   | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------------------------------------------------------------------------------------------------- | ------------------------------------ | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Kaggle "Massive Missile Attacks on Ukraine"** (Petro Ivaniuk, `piterfm/massive-missile-attacks-on-ukraine`) | A, B: the backbone                   | Hosea downloads it (needs a Kaggle login); a Code session can't fetch it | CSIS's Firepower Strike Tracker uses it and says it matches the Air Force's official counts. "Destroyed" includes weapons lost to electronic warfare (EW). Expected files (**not yet verified**): `missile_attacks_daily.csv` (one row per report × model, with launched/destroyed counts, launch place, target, time window) and `missiles_and_uav.csv` (a model reference table). Verify the columns, license and last-update date in Phase 0.                                                                                                                           |
| **Vadimkin/ukrainian-air-raid-sirens-dataset** (GitHub, MIT license)                                          | E                                    | Public on GitHub; the Code session can fetch it                          | `official_data_en.csv` from Mar 15, 2022; `volunteer_data_en.csv` (eTryvoga) from Feb 25, 2022; updated daily; times in UTC. **Gotchas:** official data is mostly **raion-level since Dec 2025** (oblast-level before), so roll it up to oblast. Some volunteer alerts have no end message and get `naive=True` with an assumed 30-minute end. Two permanent alerts (Luhansk from Apr 4, 2022; Crimea from Dec 10, 2022) are **not listed**, so exclude both regions or flag them. Check whether the yellow/red alert levels introduced in 2026 appear in the data at all. |
| **MDAA Ukrainian War Tracker** (missiledefenseadvocacy.org)                                                   | Optional cross-check for 2025 onward | Public download                                                          | Uses only the Air Force's Telegram; covers Jan 1, 2025 onward; updated weekly.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| **Event annotations**                                                                                         | Chart markers                        | Compiled by hand during the build                                        | Each marker needs a citation. Candidates: Shaheds first used (Sept 2022), start of the Oct 2022 energy campaign, the March 2025 US aid pause, the Aug 12, 2026 restriction on ballistic-missile figures, the 2026 two-level alert system. Hosea reviews the list before it ships.                                                                                                                                                                                                                                                                                          |

**Checked and rejected**
- **RaidTrend** (archived June 2022).
- **alerts.in.ua API** (history goes back only one month, at 2 requests/minute). It's not usable for historical work, but could be useful later for a live view.
- ACLED is deferred to v2.

**Snapshots:** each refresh is to be a frozen, dated release that a team can pin (#107). The owner chooses when to refresh and where it cuts off; no course date sets it. The build reruns from one command, and the snapshot date appears on every page.

---

## 4. Data model (after processing)

All processing happens offline in Python. The site only loads small, precomputed JSON or Parquet files.

- **Attack night** is the unit for night sizes, massive nights and saturation; monthly figures also count daytime reports ([which reports count](data-audit.md#which-rows-count)). An Air Force morning report covers roughly 18:00–09:00 Kyiv time, so one night spans two calendar dates. Key each night by the date it *ends*, and document that.
- **Weapon-class taxonomy:** map the raw `model` strings to a short list of classes: Shahed-type and decoy drones · cruise missiles (Kh-101/555, Kalibr, Kh-59/69) · ballistic (Iskander-M, KN-23) · aeroballistic and hypersonic (Kinzhal, Zircon) · anti-ship and other (Kh-22/32, Oniks) · guided bombs, if present. Combined entries are never split by guesswork: one whose components share a class (such as "X-101/X-555 and Kalibr") takes that class, and one that crosses classes goes to **mixed**. Reconnaissance, tactical and unidentified UAVs and bombs are excluded from totals. The mapping is an editable CSV in the repo; rules and decisions are in [data/reference/README.md](../data/reference/README.md).
- **Oblast gazetteer:** one canonical English name and ISO 3166-2 code per oblast, with aliases covering Ukrainian, transliterated and Kaggle spellings. Boundaries come from an Admin-1 GeoJSON (the alerts repo ships Admin-2; dissolve it to Admin-1 or use a standard Admin-1 file).
- **Derived tables:**
  - `nights` (date, class, launched, destroyed, n_models, is_massive)
  - `monthly_by_class`
  - `alert_hours_monthly` (oblast, month, hours, n_alerts)
  - `alert_daily` (for the calendar view)
  - `annotations`
- **Data-quality flags** are carried as columns and shown in the UI:
  - "Destroyed" includes EW-lost weapons.
  - Some missile counts, ballistic among them, are unpublished from Aug 11, 2026.
  - Some alert end times are assumed (`naive`).
  - Luhansk and Crimea are excluded from alert totals.
  - The alert data switches from oblast to raion granularity in Dec 2025.

**Definitions, settled in Phase 0 (#5) and shown in the UI.** The full rules are in [data-audit.md](data-audit.md#definitions).
- **"Massive" night:** more weapons launched than 95% of the attack nights in the same calendar year. Explain it in plain language, show that year's bar, and keep it consistent.
- **Intercept rate:** destroyed ÷ launched for each class by month, with the EW caveat shown on every chart that uses it. A class-month with fewer than 10 eligible launches is a gap. Missile classes have no rate from August 2026.

---

## 5. Guided mode (a self-paced tour)

The reader steps through numbered stops with Next/Back or the arrow keys. Each stop sets the charts to a fixed view, highlights one point and shows a 1–2 sentence caption in large type. A small "stop 4 / 11" indicator is always visible. Each stop also has a URL hash (`#stop-4`), so a link can jump straight to it. The tour has no time limit. Clicker keys and the large-text "Projector view" stay in, for anyone who does present it.

The original draft of the stops follows. The titles and captions on the site are the ones the owner approved (§11).

1. **Title.** "Every night, an air war." Three headline numbers, each with its own dates: total launched since Sept 28, 2022, the share intercepted (with the caveat) and mean alert hours per area.
2. **The long view** (A1). Monthly launches by class since Sept 28, 2022, with event markers.
3. **Drones changed the game** (A1). Shahed-type launches singled out, noting that the counts include decoys, which can't be separated.
4. **Ordinary vs. massive nights** (A2). The distribution of salvo sizes and how the threshold is defined.
5. **Anatomy of one massive strike** (A3). One record night broken down by class and launch area.
6. **Rhythm** (A4). Calendar heatmap; ask the room "do you see a pattern?" before revealing the day-of-week chart.
7. **How well do defenses hold?** (B1). Intercept-rate lines by class. The definition of "destroyed" is shown prominently.
8. **Saturation** (B2). Scatter of salvo size against number not intercepted.
9. **The civilian clock** (E1). Map of alert hours, animated across the months.
10. **Three cities** (E2). A frontline oblast, Kyiv and a western oblast compared by month.
11. **What this data can't tell you.** Data-literacy stop: reporting windows, EW, OPSEC gaps, no trajectories or impact points.
12. **Over to you.** Three generic design questions for students to carry into their projects (see §7).

---

## 6. Free-exploration mode

- **Layout:** three chart tabs (Attacks · Defense · Alerts) plus reference pages, including **Data & Methods**. The letters A, B and E name the question groups in §2 and stay in code and docs, but not on the tabs.
- **Global controls:** date range (brush or slider), weapon-class toggles and an oblast picker for the E tab. Filter state lives in the URL so views can be shared.
- **Charts:**
  - **A:** stacked monthly bars by class; launches in daytime reports by month above daytime alert hours (#129); salvo-size histogram with the massive threshold marked; calendar heatmap; day-of-week bars; small multiples of class mix over time.
  - **B:** intercept rate over time by class, with the low-count gaps; saturation scatter with class coloring and hover details for each night; before/after panels for selected annotations.
  - **E:** choropleth of alert hours with a month slider; line chart comparing up to three oblasts; alert hours against launches over time.
- **Every chart has:**
  - a one-line subtitle, with a "How to read this" note and methods collapsed under the chart (#58)
  - hover tooltips
  - a "Show as table" toggle (for accessibility, and to show the actual numbers)
  - the data-quality badges that apply to it, as labels that open the full text; each tab also lists them once at the top (#58)
- **Data & Methods page:** sources and licenses, the snapshot date, the taxonomy table, definitions, the known gaps listed in §4, how to cite, and a changelog.

---

## 7. Teaching layer

- **Generic discussion prompts** on stops and tabs, not tied to particular challenges. For example:
  - If you were designing a warning system, what does the alert-hours map tell you about false-alarm cost?
  - What would you need to know that this data hides?
  - Why might intercept rate be a misleading metric?
- **Glossary popovers** for weapon classes, Shahed-type, decoy, EW, salvo and reporting window.
- **Weapon-class primer** (#87), on its own page: a card for each of the five classes with cited published figures, and notes on mixed counts and excluded types. It isn't a guided stop.
- **Tone:** factual and sober. Counts, not spectacle. Educational diagrams and images are allowed. No spectacle, such as strike or damage scenes or dramatic effects, and no propaganda imagery, including Russian-source.
- **Weapon drawings** (#89): on the primer cards, one member of each class as a plain outline at one shared scale, beside a person. Only cited dimensions are to scale.

---

## 8. Design, stack and hosting

- **Hosting:** a static site. **GitHub Pages is the default** (same pattern as ACW and StackWatch, no secrets needed because the data is baked in). Vercel works too if it ends up easier. It can be linked from sites.mit.edu/build4ukraine (#29).
- **Suggested stack** (the Code session can adjust):
  - **Offline data build:** Python (pandas + DuckDB) → small JSON files committed to the repo, run with one command such as `make data`.
  - **Front end:** Vite + TypeScript, Observable Plot for charts, d3-geo for the map. No backend.
- **Repo:** new public repo, suggested name `b4u-air-war-dashboard`. Raw source files go in `data/raw/` (gitignored if the Kaggle license forbids redistribution; check in Phase 0), processed outputs in `data/processed/`.
- **Visual design:**
  - Large type in guided mode, high-contrast palette, no reliance on color alone.
  - Light and dark themes are optional, and light is the default.
  - One consistent color per weapon class across every chart.
  - Run the dataviz skill's palette validator.
- **Accessibility (WCAG 2.2 AA):**
  - keyboard navigation for the stops and all controls
  - a table alternative for every chart
  - meaningful alt text and descriptions
  - checked contrast
  - reduced-motion setting respected for the map animation
- **Performance:** must load quickly. Keep the site's total data and fonts under 2 MB.

---

## 9. Build plan

**Done:** the original Phases 0–5 (data audit, pipeline, exploration tabs, guided mode, Data & Methods, annotations and the teaching layer) and the Phase 6 accessibility review ([accessibility-review.md](accessibility-review.md), which records its results and limits). The lecture deadlines and rehearsal are dropped. Where issues and code comments cite a phase, they mean that original numbering.

**Next, to make the repo a project starter** (milestone "Project starter"):

1. **Restate the purpose** (#104). *Done when:* remaining lecture wording is history or intentional.
2. **Make forks work** (#105): tests that don't depend on the current snapshot, one site config file, rules split between forks and this repo, and a forking guide. *Done when:* a fresh clone without raw files passes its checks by following the guide, and a data refresh fails tests only on real data rules.
3. **Package the data** (#106): CSV exports, a data dictionary, license notices and a starter notebook. *Done when:* tests show the exports match the built tables, and the notebook runs from top to bottom.
4. **Versioned releases** (#107, then #28). *Done when:* the process is documented and the first release is cut by following it.

Deploying (#27) and linking from the course site (#29) stay the owner's calls.

---

## 10. Conventions for coding sessions (also in the repo's `AGENTS.md`)
- Data is never fetched at page load. Everything is precomputed and versioned with the snapshot date.
- Never present a reported intercept rate without the EW caveat. Never present a launch count from Aug 11, 2026 on without the missile-restriction flag.
- Keep raw source column names in `data/raw/`. All renaming happens in one mapping module.
- Weapon-class colors are defined once and imported everywhere.
- Describe changes around annotated events neutrally. No causal language unless an analysis actually supports it.
- No real-time data and nothing that could work as live targeting or warning information. This is a retrospective tool. Analysis that informs the design of future warning systems is in scope, including flight times and distances by weapon class, launch area or oblast. Show them as ranges of published nominal estimates with their sources, and never as guidance for when to take shelter or for an attack under way.
- If something is ambiguous, write the question down in the Decisions section of this note rather than guessing.

---

## 11. Decisions

**Shahed-type flight profiles by period (owner, Dec 14, 2026, #153).** The coding agent added reported altitudes and dive angles of Shahed-type drones by period to the range and speed page, from news and analysis pages read on Dec 14, 2026, and asked the owner three questions on the issue. The owner said altitude figures are fine, which makes an exception to the "qualitative only" rule for flight profiles (#88); that the sources are fine, with a note about them near the figure; and approved the drawing, its wording, its Data & Methods text and changelog entry. The approval doesn't record an accessibility or projector check.

**Keyboard shortcut sheet (owner, Dec 13, 2026, #100).** The owner asked the coding agent to claim and resolve the issue. The agent wrote the sheet's wording and added a footer button that opens it and a checkbox that turns `?` off, for WCAG 2.1.4. After the agent showed them the wording, the button and the checkbox label, the owner approved them. The approval doesn't record a look at the sheet's layout.

**Weather and moonlight (owner, Dec 13, 2026, #131).** The owner asked the coding agent to claim and resolve the issue, which adds a table no project has asked for (§1), and approved, from options the agent put to them, downloading ERA5 weather from Open-Meteo for Kyiv, Kursk and Primorsko-Akhtarsk. The agent chose the rest: the variables, the 18:00 to 09:00 window, the near-freezing rule, the chart on the Attacks tab, its groups and wording, and the Data & Methods text and changelog entry. On Dec 13, 2026 the owner approved the chart, its wording and the choices listed in PR 150, which the agent had summarized to them. The approval doesn't record an accessibility or projector check.

**Visual-analytics changes (owner, Nov 30, 2026, #120).** The owner asked for a same-scale toggle wherever neighboring charts have different scales, and, from options the coding agent put to them, chose year-earlier figures on the summary tiles over sparklines. They haven’t reviewed any of the new wording, including what the range and speed page (#88) shows with the toggle on.

**Purpose restated (owner, Nov 29, 2026, #104).** The owner said that tying the repo to lectures and lecture dates was a misinterpretation: the website isn't meant to be used directly as a lecture tool, but to bootstrap data for a range of related projects in the Build for Ukraine class. The owner chose these from options the coding agent put to them, then approved the agent's plan:
- **Main use:** teams fork the code. The agent had suggested putting data first, with forking and the site both supported.
- **Guided mode:** kept as a self-paced data tour, without lecture timing, projector or rehearsal requirements. Changed captions still need the owner's approval.
- **Data scope:** package the current data. New tables wait until a project asks.
- **Updates:** versioned, dated releases that teams can pin, refreshed when the owner chooses.
- **Supersedes, below:** the Purpose, Modes and Guided mode entries, the student data pack's "not yet", and any rehearsal, Jan 13 or Dec 31 deadline and projector requirement. "Build the full plan" stays as the record of why a dashboard was built. Older entries are left as written. This doesn't withdraw any approval of wording or choices that they record.

Wording approval (owner, Nov 29, 2026, #104): the owner approved the coding agent's new on-screen wording in PR 108, which the agent had quoted to them: the footer's "retrospective tool" sentence, the matching Data & Methods sentence, the page description and the changelog entry. It doesn't approve the PR's other changes to the docs, or record an accessibility or projector check.

Forks (#105; built by the coding agent; the owner's approval of the rules split is below): `AGENTS.md` keeps the rules a fork should inherit, all twelve hard rules among them, with their numbers unchanged. Owner sign-offs, approved wording, deployment and the issue process moved to [maintaining.md](maintaining.md), which `AGENTS.md` tells an agent to follow when it's working on this repository. The deploy and dependency-graph workflows run only here. Tests read where the data ends from the built tables; tests of facts in the current history are left as they are. The alerts tab's note on where alert figures end is now built from the data and reads the same on this snapshot. [forking.md](forking.md) is the guide.

Rules split approval (owner, Nov 30, 2026, #105): the owner approved moving the sign-off rules out of `AGENTS.md` into [maintaining.md](maintaining.md). Before approving, they were told that an agent working on this repository now has to open that second file to see which wording is approved. This doesn't review the rest of the #105 work, including the forking guide.

Wording approval (owner, Nov 30, 2026, #102): the owner approved the Data & Methods paragraph saying what the tool isn't for, quoted to them in full, as the second paragraph of Snapshot, replacing that section's sentence "This is a retrospective tool, not for live warning or targeting." They chose it over the issue's draft, which ruled out "warning" without "live" and said all the data ends at the snapshot date. It has no changelog entry, since no data, definition or figure changed. The approval doesn't record an accessibility or projector check.

Definition sliders and gap scatter approval (owner, Dec 13, 2026, #134, #135): the owner answered "Yes, approve all" to the coding agent's question about the new wording and choices in PR 148: the sliders and their notes, the scatter's title, subtitle and notes, its discussion prompt, the Data & Methods section with its traces and changelog entry, the readings tested and the values tried, the year colors, the slider ranges, and publishing below-minimum rates in their own column. The agent listed these and didn't quote the text in full. The approval doesn't record an accessibility or projector check.

Definition sliders and gap scatter (#134, #135; built by the coding agent; the owner's approval is above):
- **Sliders:** the massive-night percentile (80 to 99, on the attacks tab) and the minimum launches for a rate (2 to 30, on the defense tab). The URL keeps them as `massive` and `minimum`, only when they differ from the published 95 and 10. Reset filters leaves them, guided mode never reads them, and no built figure changes apart from the new column. At another value each affected chart says so in its subtitle. The defense tiles and before/after panels follow the minimum too.
- **Rates below the minimum:** the pipeline publishes them in `intercept_rate_below_minimum`, leaving `intercept_rate` and its gaps as they were. Missile months under the reporting restriction and mixed rows have neither.
- **Gap scatter:** all years on one chart, each with its symbol, color and bar ([yearStyles.ts](../site/src/theme/yearStyles.ts)), a square-root days axis and no fitted line. It has no headline, so its heading is its name. The owner approved its discussion prompt.
- **Robustness section:** Data & Methods tries percentiles 90, 95, 97 and 99 and minimums 5, 10, 20 and 30 on seven readings of the charts ([robustness.ts](../site/src/methods/robustness.ts)). Which readings and which values count as reasonable were the agent's picks, which the owner approved.

**Settled (Nov 25, 2026)**
- Purpose: teaching material for Build for Ukraine 3.0.
- Scope v1: question families A, B and E.
- Form: a dashboard is the main deliverable; notebooks and a repo are secondary.
- Modes: guided (lecture) and free exploration.
- Language: English only for now.
- Challenge-specific prompts: not yet.
- Student data pack: not yet, but on the roadmap (§12).
- Hosting: GitHub Pages or Vercel, whichever is easier. Default is GitHub Pages.
- Data: frozen snapshot with manual refresh.
- Guided mode: Day 1 context segment, about 20 minutes, step-through stops.
- Alert source: the Vadimkin sirens dataset (RaidTrend and alerts.in.ua history rejected).
- Build vs. reuse: **build the full plan** (all of Phases 0–6), chosen over a slide deck only or a scoped-down build. §14 records the prior-art review behind that choice.
- Kaggle license (checked Nov 25, 2026, #1): CC BY-NC-SA 4.0. Processed data may go in a public repo with attribution, a note of changes, noncommercial use and the same license on adapted data. Details are in [data-audit.md](data-audit.md#license-and-redistribution). Visibility and the code license are still the owner's call (#26).
- Weapon classes (Nov 25, 2026, #3). The owner delegated the choices to the coding agent, which decided them; [data/reference/README.md](../data/reference/README.md#decisions) has the reasons.
  - Counted: Shahed-type and decoy, cruise, ballistic, aeroballistic and hypersonic, anti-ship and other, and mixed (no class intercept rate).
  - Excluded from totals, the massive-night threshold and intercept rates: reconnaissance, tactical and unidentified UAVs (including Lancet) and bombs. List them on Data & Methods.
  - No separate mixed-cruise bucket (changes the original §4): rows naming only cruise missiles are cruise.
  - Cross-class rows aren't split, so the A and B charts must say that some class series and rates don't cover every launch of that kind.
- Phase 0 definitions (owner, Nov 25, 2026, #5). The owner chose these from options the coding agent put to them. The full rules are in [data-audit.md](data-audit.md#definitions); details marked *agent's detail* there are the agent's.
  - **Massive night:** more weapons launched than 95% of the attack nights in the same calendar year. The bar differs by year, so massive nights per year aren't charted as a trend. Chosen over one percentile for all nights, a fixed 300+ and 30+ missiles. The agent didn't offer a fixed 100+: it would mark 87% of 2026 nights.
  - **Intercept rate:** monthly destroyed ÷ launched for each class, with at least 10 launches. Rows with unpublished, blank or impossible counts are left out. Mixed rows get no class rate. Every chart carries the EW caveat. **Missile-class rates end at July 2026.**
  - **Rows:** only national military reports count. Daytime reports count in monthly totals, not in a night's size or the massive test. Unpublished counts are unknown, never zero.
  - **Restriction flag:** from Aug 11, 2026 (not Aug 12), as a missile-reporting restriction. The first `hidden` rows end that day. The Kaggle page says Aug 10, and LIGA and Meduza say the Aug 9 report already gave no missile count; the Air Force confirmed the change on Aug 12 (#15).
  - **A5 is dropped from v1.** Decoys can't be separated, and jet-drone figures cover only about three months.
  - **Wording:** "since Sept 28, 2022" for strike figures. Stop 1 shows alert hours as a mean per area (23 oblasts and Kyiv city), not a national total.
- Weapon-class sign-off (owner, Nov 25, 2026, #5): the owner signed off on the classes decided on #3. `Geran` rows keep their class, but they come from a regional command, so the row rule above leaves them out of figures.
- Repo: `ukraine-air-war-dashboard` (replaces the name suggested in §8). Private until the data license check and a review are done.
- License review and going public (owner, Nov 25, 2026, #26). The owner chose these from options the coding agent put to them:
  - **Visibility and hosting:** a public repo, with the site on GitHub Pages. The repo becomes public after the #26 fixes merge, changed by the owner or on their explicit instruction.
  - **License:** MIT for the code and CC BY 4.0 for our docs and teaching text. Data from other sources keeps its own terms; [LICENSING.md](../LICENSING.md) lists them. The agent wrote that file, including which files fall under which terms.
  - **Content:** publish as it is, including the history, issues, the commit email, the prior-art review in §14, the roadmap's partner ideas and the records of choices delegated to agents.
  - What the review covered (by the coding agent): file paths in all history, pattern searches of history, issue and pull request text, comments and Actions logs, and the data licenses. It found no archives, `data/raw/` files or secrets by those checks. It didn't read every line, and it isn't legal advice.
  - Agent's changes for a public repo: the built site ships license notices, and the dependency list leaves out issues opened by anyone but the owner, members and collaborators.
  - **Ownership and approval:** on Nov 25, 2026 the owner confirmed that Hosea Siu is the right copyright holder in [LICENSE](../LICENSE), and that no other approval is needed to publish.
  - **Done:** on Nov 25, 2026 the owner merged #48 and made the repo public, and asked the agent to record it. The agent checked that GitHub reports the repo as public with an MIT license, and that its page loads without signing in. This replaces the "private until" note above. The site isn't deployed yet (#27).
- Early preview (owner, Nov 25, 2026, #27): after enabling GitHub Pages, the owner chose to deploy the unfinished dashboard now, from options the coding agent put to them, instead of waiting for the #25 review. A workflow publishes it from `main`, so merges that touch the site or its data go live. The agent wrote the preview note on the site; the owner hasn't reviewed its wording. #27 stays open.
- Annotation list (#15): on Nov 25, 2026 the owner approved the nine verified rows in [annotations.csv](../data/reference/annotations.csv). The two unverified rows stay off the site.
- Site scaffold (#10): pages are URL hashes, so static hosting needs no rewrite rules. There's one light theme. The six counted classes have custom colors that pass the dataviz validator on white, for all pairs and not just adjacent ones, plus a pattern, symbol and dash each ([classStyles.ts](../site/src/theme/classStyles.ts)). Excluded classes aren't charted and have no color.
- Palette and hatching (owner, Nov 26, 2026, #61): the owner chose palette A of the three the coding agent proposed, approved moving the oblast comparison colors clear of it ([areaStyles.ts](../site/src/theme/areaStyles.ts)), and chose faint hatching in bars, with full-strength keys, over a patterns toggle.
- Chart frame (#12): badges are derived from what each column measures, the dates the chart covers and pipeline row flags, and a chart can't switch one off ([flags.ts](../site/src/chart/flags.ts)). The restriction flag applies to launch-based figures, including destroyed counts and rates, from Aug 12, 2026 (moved to Aug 11 on #5, above). Besides the §4 flags, launch figures broken down by class say that mixed rows aren't split. Every chart that counts alerts shows the Luhansk and Crimea exclusion, and the alert-area flag applies from 2025. The agent wrote the badge wording; the owner hasn't reviewed it.
- Issue dependencies: GitHub's "blocked by" links are the only record. A GitHub Action generates a graph and list from them in #152, which replaces the hand-kept table in `DEPENDENCIES.md`.
- Gazetteer and boundaries (Nov 25, 2026, #4; decided by the coding agent): [gazetteer.md](../data/reference/gazetteer.md). 27 areas keyed by ISO 3166-2, matched by exact alias. Luhansk oblast, Crimea and Sevastopol are out of alert totals, leaving 24. Boundaries are OCHA's COD-AB v05 Admin-1 (source: Kartographia, CC BY-IGO), simplified. They include Crimea and Sevastopol as part of Ukraine and show no front line or areas of control. Kaggle's `Kryvyi Rih` counts as Dnipropetrovsk oblast, and `Ukraine` stays nationwide.
- Alert coverage (owner, Nov 25, 2026, #2): alert figures end at July 2026, because the official file stops Sept 7, 2026 and August is incomplete. No volunteer-only view for later months. Check upstream again at the snapshot refresh (#28). This overrides §3's snapshot date for alert data and affects E1–E3 and stops 9 and 10.
- Alerts after July 2026 (owner, Dec 13, 2026, #130): changes the Nov 25 decision that alert figures end at July 2026. Official figures run to Aug 28, 2026, with August a flagged part month left out of averages. A separate volunteer table and chart cover September to November 2026 as hours with any part of an oblast under alert, without Donetsk and Dnipropetrovsk, and are never joined to the official figures. The owner asked for the new source without a class project requesting it (§1) and chose this from the options ([audit](data-audit.md#alerts-after-july-2026)). Wording approval (owner, Dec 13, 2026): the owner answered “Yes, I approve it” to the coding agent's question about the unreviewed wording in PR 151: the two new badges, the volunteer chart's text, the Data & Methods text and changelog entry, the Alerts tab notes, and the daytime chart's end marker (#129). The agent listed these and didn't quote the text in full. The approval doesn't record an accessibility or projector check.
- Alert roll-up (owner, Nov 25, 2026, #2): drop exact duplicates, exclude Luhansk and Crimea, leave out hromada rows, and average each oblast's raions (each raion's rows plus oblast-wide rows), splitting at Kyiv-time midnight. An oblast alert-hour is then an hour for the average raion, and months after the 2025 switch are only partly comparable. Full rule and limits: [data-audit.md](data-audit.md#roll-up-rule).
- Alert tables (#8; built by the coding agent): columns and limits are in [data/README.md](../data/README.md#alert-tables). Days and months are Kyiv time. `n_alerts` is the per-raion average of merged alert periods, counted when they start. The official file has no `naive` column, so `alert_end_assumed` marks periods that include a counted row lasting exactly one hour, the length the upstream parser assigns. `alert_granularity_change` is set from January 2025, matching the chart frame. On Nov 25, 2026 the owner accepted three of these choices: the tables use the official file only, from April 2022; the alert-area flag starts in January 2025, not Dec 2025 as §3 and §4 say; and `alert_end_assumed` follows the one-hour rule.
- Pipeline (#6): one command, `uv run python -m pipeline`, stands in for `make data`. The coding agent defined `snapshot_date` as the latest `time_end` date in the daily strike file, so it doesn't depend on file timestamps. This doesn't settle the snapshot cutoff below.
- Strike tables (#7; built by the coding agent, not yet reviewed by the owner): columns are in [data/README.md](../data/README.md#strike-tables). The agent's choices, beyond the Phase 0 definitions: `destroyed` is summed only over rows where both counts are usable, and `launched_with_outcome` gives the matching launches. A date has a night if it has any counted national report that isn't daytime; if none of its counts is known, `is_massive` is null and it stays out of the percentile (no such date in this snapshot). `n_models` counts raw strings, unknown-count ones included. The restriction flag is on every class's row from the night of Aug 11, 2026, and on all of August in monthly rows. Missile destroyed counts after July stay in both tables, flagged, with no rate; this doesn't decide the open question below. Launch places are listed as reported, never split or counted, with one Cyrillic lookalike letter made Latin. An unlisted source account stops the build, and `watch` video links, which name no account, are accepted only in excluded classes.
- Global filters (#11; decided by the coding agent): the date range is whole months, set with two sliders, from Mar 2022 (the first official alert month) to the snapshot month. Strike data starts later and alert figures end earlier, and each tab says so. The six counted classes can be turned on and off, including all off. The oblast picker takes up to three of the 24 areas in alert totals and starts empty, so it doesn't settle the comparison oblasts below. State is kept in the query string, leaving out defaults. A change replaces the history entry instead of adding one.
- Filter bar (#60; built by the coding agent, not yet reviewed by the owner): replaces the two sliders and the open form above. The filters show as a one-line summary that sticks to the top of the window once the page scrolls past it; the tabs scroll away. Edit opens a panel over the page, which closes on Escape or when focus or a press goes elsewhere. The date range is one track with two thumbs. The presets are All, each calendar year the filter covers from January to December (now 2023–2025), and Last 12 months, which ends with the snapshot month, partial or not. A preset writes ordinary months to the URL, so a "Last 12 months" link doesn't move with a data refresh and, having no "to", runs to the new latest month. Each tab's filter notes stay on the page below the bar.
- Alert map (#18; built by the coding agent, not yet reviewed by the owner): one month at a time from the monthly table, with a slider, previous and next buttons and an optional play button (1.2 seconds a month, never automatic, stops at the last month). With the system's reduced-motion setting on, there is no play button. The month filter limits the months offered, the class toggles don't apply, and chosen oblasts are outlined. The map's month isn't in the URL. Colors are six fixed blue steps (under 25, 25–50, 50–100, 100–200, 200–400, 400 or more hours), the same for every month, and each area shows its rounded number. Excluded areas are hatched, labeled and listed in the table, never zero. The alert-area badge keeps the January 2025 start the owner accepted on #8, not the "Dec 2025" in #18's wording. The agent reworded the assumed-end badge to say ends *may* be assumed, because the source doesn't mark them.
- Tab A charts (#13, #14; built by the coding agent, not yet reviewed by the owner):
  - **Class filter:** it sets which classes are drawn and counted in night sizes. A class's share of a month stays out of all counted classes. With any class off, the histogram hides the massive bars, which are defined on all counted classes. Massive labels in the calendar and day-of-week bars still come from all counted classes, and the chart of gaps between massive nights ignores the class filter.
  - **Class mix:** one panel per class showing its monthly share, each with its own vertical scale.
  - **Salvo sizes:** one row per year on shared scales, in bins of 25, each with that year's median and bar (#63; before that, five separate panels). The axis is capped at 600, or higher if a year's bar needs it, with one overflow bin; the table gives each year's largest night. Labels and captions round a bar down to a whole number, which marks the same nights as the exact bar (127.55 reads "more than 127"; rounding to 128 would not). Tables and tooltips keep it in full.
  - **One night:** offers the massive nights in the months shown and opens on the largest. Launch areas are listed as reported, with no counts, in a table. A strip shows every night of that year by date, with the chosen night and the year's bar marked (#64); it counts all counted classes whatever the class filter shows. On stop 5 it comes after the launch areas. The component takes its night and classes as settings, for stop 5.
  - **Rhythm:** the calendar uses six fixed blue steps ([nightScale.ts](../site/src/theme/nightScale.ts); gray before #64), in the alert map's blue family but starting darker so they stand out from empty dates. Lines separate the months. Day-of-week bars show median night size and massive nights.
  - **Seasons:** no seasonal pattern is charted or claimed. The [data audit](data-audit.md#what-each-question-can-support) found that about four winters can't support a firm one; the calendar says so.
  - **Restriction flag:** the 2026 massive bar uses nights from Aug 11 on, so anything that shows it, or labels a night with it, is flagged even for earlier 2026 nights.
- Glossary and discussion prompts (#24): on Nov 25, 2026 the owner approved the wording of the coding agent's drafts in [terms.ts](../site/src/glossary/terms.ts) and [prompts.ts](../site/src/teaching/prompts.ts). The "salvo" and "reporting window" definitions may need another look once salvo sizes and daytime reports are settled. #5 settled both; the agent found that the two definitions still read correctly and didn't change them.
- Tab E comparison and launches (#19; built by the coding agent, not yet reviewed by the owner):
  - **Comparison:** monthly alert hours, one line per oblast, on one scale from zero. The month and oblast filters apply. With no oblast chosen it shows Kharkiv oblast, Kyiv city and Lviv oblast, which doesn't settle the question under Open. An oblast keeps its line color while others are added or removed on the same visit. The three colors are separate from the weapon-class colors.
  - **Launches and alert hours:** two aligned panels, each with its own scale, with no correlation, ratio or trend line. Alert hours are the mean of the 24 areas in alert totals; the oblast filter doesn't change them, because monthly launches aren't broken down by oblast. The month filter applies to both panels and the class toggles to launches. A total over only some classes carries the mixed-rows badge.
  - Launches run to the snapshot month, so the restriction flag appears. Alert hours stop at July 2026 and are gaps after that, labeled, never zero. A month with no published launch count has no bar.
- Saturation after the restriction (owner, Nov 25, 2026, #16): B2 keeps nights from Aug 11, 2026, with the restriction flag, a note about the possible copied counts, and a mark that sets them apart. The owner chose this from options the coding agent put to them; the other main option was to end the chart at Aug 10.
- Tab B charts (#16; built by the coding agent, not yet reviewed by the owner):
  - **Intercept rate:** one panel per class with a class rate, all from 0% to 100%, with lines broken at every gap, including months with no report. For missile classes from August 2026, the table also leaves out the destroyed and launched counts, which would give back the suppressed rate. Below the 10-launch minimum, both counts are shown.
  - **Saturation:** night size against `launched_with_outcome − destroyed`. A night where some published launches have no usable outcome is in the table but has no point (three nights in this snapshot).
  - **Class mix:** panels for one, two, and three or more classes reported, on shared scales. A point's color and symbol show the class with the most published launches. A mixed row counts as one class. Nights from Aug 11, 2026 are drawn hollow.
  - **Filters:** the classes turned on set each night's size, mix and number not reported destroyed. No massive bar is drawn, and no trend or reference line is fitted.
- Before/after panels (#17; built by the coding agent, not yet reviewed by the owner):
  - **Events:** the March 3, 2025 US aid pause (shown first), its lifting on March 11 and the Oct 10, 2022 energy strikes, all from the owner-approved rows. The agent left out the other approved rows: the Shahed shoot-down predates the strike data, missile rates end before the August 2026 reporting change, and the two-level alerts, both Oreshnik strikes and the August 2026 attack series weren't judged useful anchors for comparing intercept rates.
  - **Windows:** 30, 60 or 90 days on each side, 90 by default, chosen before looking at the results. The event's date is in neither. A window the data cuts short says how many days it covers (12 before Oct 10, 2022). Other approved events dated inside the windows are listed with their citations: the aid pause and its lifting fall inside each other's windows.
  - **Figures:** added up from the nights table, so daytime reports are out and they don't add up to the monthly rates. The monthly rules apply to each window: at least 10 launches, no mixed rate, and no missile rate or counts once a window reaches August 2026. Each class shows its launches and nights, and each window its days and nights. No difference is calculated or tested.
  - **Filters:** the classes turned on apply; “Months shown” doesn't. The event and window length aren't in the URL.
  - **Wording:** the agent read the captions for causal wording. A test checks the panels' fixed notes and the offered events' text against a list of causal words, apart from the sentence saying a difference doesn't show cause.
- Build checks, summary report and CI (#9; built by the coding agent, not yet reviewed by the owner): the build prints a summary report and stops if the site's data would pass 2,000,000 bytes, counting every processed JSON file and the site's reference files before minifying or compression. Output stays JSON. The report's all-class share reported destroyed and mean alert hours per area follow the two decisions below. CI lints and tests the pipeline on made-up inputs and the committed tables; the checks on real raw files run only where those files are. The optional MDAA cross-check wasn't done.
- All-class share (owner, Nov 25, 2026, #9; for #21): any all-class share reported destroyed is computed through July 31, 2026, and says so. The owner accepted the suggestion the coding agent had recorded under Open. Like other shares, it carries the EW caveat.
- Alert hours on stop 1 (owner, Nov 25, 2026, #9; for #21): mean alert hours per area are shown for an average month, not as a total, with their own dates (April 2022 to July 2026 in this snapshot). The owner chose this from the two options, and the coding agent had suggested it. This doesn't approve the stop's caption.
- Guided stop captions (owner, Nov 25, 2026, #21): the owner approved the six titles and captions in [stops.ts](../site/src/guided/stops.ts) as the coding agent drafted them. Before approving, they were told that stop 1's title from §5, “Every night, an air war”, isn't literally true of the data (175 of 365 dates in 2023 have no night, which may mean quiet or unreported), and that the agent thought stop 3's title, “Drones changed the game”, also from §5, claims more than a launch chart shows. This approves the titles and captions, not the other wording or choices below.
- Guided stops 1–6 (#21; built by the coding agent; apart from the titles and captions, not yet reviewed by the owner):
  - **Fixed views:** each chart covers every month of the strike data and ignores the exploration filters.
  - **Stop 1:** launches are all published counts in `monthly_by_class`. The share and the alert hours follow the owner's two decisions above; the share is over all counted classes, with no minimum count.
  - **Stop 2:** a numbered marker for every verified, approved annotation, with its date, label and citations under the chart. The Sept 13, 2022 event is marked on September's bar and noted as before the strike data.
  - **Stop 5:** the night with the most published launches, picked from the data, so a refresh can change it.
  - **Stop 6:** Next, or a button, swaps the calendar for the day-of-week chart; a second Next moves on. The prompt is the approved one from #24.
  - **Projector layout:** on stops, “How to read this” sits below the chart, badges sit side by side, page headings are smaller, and chart height follows the window. At 1280 × 720 the calendar's last row, stop 1's last alert notes and most notes under the charts need scrolling.
- Guided stop text for stops 7–12 (owner, Nov 25, 2026, #22): the owner approved the coding agent's drafts of the six titles and captions, stop 7's definition of "destroyed" and stop 11's four points, with stop 10 retitled from §5's "Three cities" to "Three places". Before approving, they were told that two of the three suggested areas are whole oblasts, that "frontline" in stop 10's caption is §5's description and the map shows no front line, and that the repo's audit records no reason for the withheld figures. This doesn't pick stop 10's oblasts, settle how stop 9's animation starts, approve the other choices below or record a walkthrough.
- Comparison oblasts (owner, Nov 25, 2026, #22): stop 10 compares Kharkiv oblast, Kyiv city and Lviv oblast. The owner confirmed §5's suggestion when the coding agent asked. Stop 10 and tab E's default share one list, so they stay the same. This replaces the notes above and below that treat the choice as unsettled.
- Guided stops 7–12 (#22; built by the coding agent; apart from the text above, not yet reviewed by the owner):
  - **Text:** it's in [stops.ts](../site/src/guided/stops.ts). The other titles are §5's. Stop 8 uses the saturation prompt and stop 12 the three closing prompts, both approved on #24; the closing three are §7's examples.
  - **Fixed views:** stops 7 and 8 cover every month of the strike data and all classes they can show; stops 9 and 10 cover every month of the alert data. All ignore the exploration filters.
  - **Stop 9:** the map opens on April 2022 with no oblast outlined. Playing stays a button the presenter presses, never automatic (as on #18), and a clicker's Next moves to stop 10 without starting it. With reduced motion on, there is no Play button.
  - **Stop 10:** the areas are the owner's pick above, from the same list as tab E's default comparison.
  - **Stop 11:** a list instead of a chart. The plan's "OPSEC gaps" point is headed "Withheld figures" and gives no reason for them, because the repo's audit doesn't record one.
  - **Projector layout:** at 1920 × 1080 each stop's chart or list is above the control bar; notes under some charts need scrolling. At 1280 × 720, stop 7's five panels go in one row and the bottom of them, and more of stop 8's chart, need scrolling. Stop 9's map sits beside its controls. Neither size was checked on a projector, and the walkthrough hasn't been timed.
- Saturation redesign (#66, Nov 26, 2026; built by the coding agent, not yet reviewed by the owner). This replaces the class-mix and hollow-point layout in the #16 notes above:
  - **One panel:** by default every night is in one panel, styled by period: faint filled gray circles before Aug 11, 2026 and hollow orange squares from then on ([periodStyles.ts](../site/src/theme/periodStyles.ts)). Overlapping circles show darker.
  - **Axes:** both use a symlog scale, which spreads out low values and still has a place for zero (many nights have nothing reported not destroyed, so a plain log scale can't show them). The chart says so under the axis, so stop 8 carries it too. The agent preferred this to hexagonal bins, which would lose the point for each night and mix the two periods.
  - **Split view:** a switch brings back the panels by number of classes reported, with the earlier class colors and symbols, which keeps §6's class coloring. The default view has none. The switch isn't a filter and isn't in the URL. Stop 8 shows the one panel; its approved title, caption and prompt are unchanged.
  - **Summary:** below the scatter, one panel per year shows the median night's share not reported destroyed in seven size groups (1–9 up to 400 or more). A group with fewer than 5 nights has no median. Because it adds classes together, it stops at July 31, 2026, applying the owner's #9 rule for all-class shares, whatever classes are shown. It counts only nights with a point on the scatter, and each night once.
- Before/after redesign (#67, Nov 26, 2026; built by the coding agent, not yet reviewed by the owner): a dumbbell chart replaces the two columns of bars in the #17 notes above. One row per class, with a ring for the window before and a filled dot for the window after on one 0% to 100% axis, joined by a line with no arrow, and both windows' rates, launches and nights beside it. A window with no rate has no dot and says why. Window length is a segmented control. Events, windows, figures, filters and the sentence saying a difference doesn't show cause are as before.
- Tab E redesign (#68, Nov 26, 2026; built by the coding agent, not yet reviewed by the owner). This adds to the #18 and #19 notes above:
  - **Sparkline:** above the map's month slider, the mean alert hours across areas for each month the slider offers, from zero, with the chosen month marked. It isn't a control, and it's left out with only one month and on stop 9. The map's badges cover its months too. Its figures are in the launches and alert hours table.
  - **Comparison:** each line's name is written at its end. All lines are drawn alike until the reader points at or presses an oblast in the key, which draws the others lighter. Stop 10 has the names and the band but no key buttons.
  - **Raion-switch band:** the comparison uses the January to November 2025 band from #58, which merged first. An earlier January to December band on this branch was dropped. The "How to read" note still says later months are only partly comparable.
  - **Crosshair:** one line through both launches and alert hours panels at the month in use, by pointer or keyboard, with a ring on its alert hours. A month without a figure has no ring.
- Comparison line focus (owner, Nov 26, 2026, #68): all oblast lines look alike until the reader picks one; no oblast stands out by default. The coding agent had built it this way and asked, and the owner chose to keep it. This doesn't review the rest of the tab E redesign above.
- Data & Methods page (#23; built by the coding agent, not yet reviewed by the owner, wording included):
  - **Tracing:** a table maps each figure to its built table, method and code; each year's massive bar, stop 1's three numbers, the raw-row reconciliation and source checksums are read or worked out from the built files. Destroyed totals in the reconciliation aren't shown, apart from the hidden rows' count, because with launches they'd give an all-class share past July 2026 (#9).
  - **Taxonomy:** generated from `weapon_classes.csv` and `model_classes.csv`, with every raw model string and the excluded classes' row counts. The latter file now counts toward the 2 MB budget, and its CC BY-NC-SA 4.0 notice is in `licenses.txt`.
  - **How to cite:** the format is the agent's. It asks readers not to cite the dashboard while the preview note is up.
  - **Links out:** the KAS link is the foundation's Ukraine Air War Monitor page, not the general series page in §13, which didn't show the monitor. The UCSC address, which the plan didn't give, is the council's “Duration of air alarms” page. Both loaded on Nov 26, 2026. CSIS refused the automated check (HTTP 403), so its §13 link is unchecked.
  - **Glossary sources:** the page says the general descriptions have no cited source. The question stays open.

- Data notes, badges and bands (#58, Nov 26, 2026). The layout is the owner's, from #58; the coding agent built it, and the owner hasn't reviewed the build or these choices:
  - **Notes strip:** a collapsed line at the top of each tab names each badge its charts show, once, and opens to the full text. It reads the badges on the page, so it follows filter and chart changes. It replaces the Defense tab's separate sentence about electronic warfare.
  - **Badges:** each is its label, which opens the full text in a popover, including on guided stops. Which badges a chart gets hasn't changed.
  - **Notes under charts:** “How to read this” and the methods notes are collapsed together under each chart. Source and credit lines stay visible (changed by #101, which the owner approved; see below). The agent wrote the one-line subtitles. Where a chart marks massive nights, the subtitle or drawing still gives each year's bar, as the data audit asks.
  - **Restricted band:** on the monthly launch, class-mix, intercept-rate, launches-and-alerts (launch panel), gaps, one-year strip and calendar charts, labeled “missile counts restricted”. On monthly axes it shades all of August 2026, whose figures include the restricted days. On date axes and the calendar it starts at Aug 11 (the calendar by whole weeks). It replaces the dashed marker on the launches-and-alerts chart.
  - **Raion band:** on the alert-hour line charts, labeled “move to raion alerts”, from January to November 2025, the months in which the audit found areas switching. The badge still applies to every month from January 2025.
  - **Alerts map:** on wide screens the tab now puts the map beside its slider and badges, as stop 9 does, so it starts on the first screen at 1280 × 720.

- Summary tiles and chart headlines (#69, Nov 26, 2026; drafted and built by the coding agent; the owner's approval is below):
  - **Tiles:** A has weapons launched, the median night and the largest night. B has the share reported destroyed for the classes shown, Shahed-type drones, cruise and ballistic missiles. E has an average month's alert hours for the mean area and each compared area. They follow the months and classes shown, and on E the oblast picker.
  - **Tile rules:** the share over several classes stops at July 2026 (#9), as missile-class shares do (#5). A share needs the monthly minimum of launches with an outcome, so with every month shown the all-class share matches stop 1's. There's no massive-night tile, because the definition fixes the share of nights it marks.
  - **Headlines:** worked out from each chart's rows, not fixed text. The chart's name moves under the headline and the earlier one-line subtitle stays, since some carry caveats. Guided stops are unchanged. A chart with nothing to say keeps its name as its heading.
- Before/after headline (owner, Nov 26, 2026, #69): the before/after chart has no headline and keeps its name as its heading. The coding agent had drafted one giving a class's rate before and after the event, said a reader might take it as the event's effect, and recommended dropping it; the owner chose to. This choice didn't approve the other headlines or the tiles.
- Summary tiles and headlines approval (owner, Nov 26, 2026, #69): after dropping the before/after headline, the owner approved the rest: the tile choices, the notes under the tiles and the other headline templates. The draft on #69 listed the tiles and an example of each headline, and pointed out concerns about the launches and alert hours, salvo-size and calendar headlines. It didn't quote the tile notes, which are in [tileData.ts](../site/src/summary/tileData.ts), or each template's other forms, in [headlineText.ts](../site/src/summary/headlineText.ts). The approval doesn't cover an accessibility or projector check (#25).
- Weapon reference data (owner, Nov 27, 2026, #86): the owner approved the coding agent's [tables and wording](../data/reference/weapons.md): the figures, member names, roles, launch platforms, notes and primer wording. Before approving, they were told that the pages were read with an automated fetch tool, that most figures hadn't been re-read against them and that many rest only on Wikipedia. This doesn't record that anyone checked the sources, and it didn't answer the three questions below.
- Weapon primer (owner, Nov 27, 2026, #86): the owner chose these from options the coding agent put to them, each the agent's suggestion:
  - **Photo links:** no separate links to outside pages with photos in v1. The cited source pages are still linked.
  - **Placement:** the primer gets its own page.
  - **Wikipedia-only figures:** show them, and say which rest only on Wikipedia.
- Weapon primer build (#87, Nov 27, 2026; drafted and built by the coding agent; the owner's wording approval is below): the page is `#weapons`, and `#weapons-<class>` opens a card. Wikipedia-only statements and figures are labeled "Wikipedia only" in words instead of †. Each figure is a span with links to its sources, and each source's own figure and note open under the table. Cards link to the attacks and defense tabs filtered to their class, keeping the other filters; the alerts tab uses classes only for one launch panel, so it has no link. Chart legends, the class filter and the Data & Methods class key link to the primer through a separate link, so class labels keep their glossary popovers. A chart with no legend has no link of its own. Guided mode hides the legend link.
- Weapon primer wording approval (owner, Nov 27, 2026, #87): the owner approved the coding agent's new wording: the page's tab name and heading, intro, section headings, field and column labels, the "Wikipedia only" label, the "About the figures" points after the first, the chart and primer links, and the new Data & Methods text, trace and changelog entry. The agent listed these items and didn't quote the text in full. The approval doesn't record a check of any figure against its source, or an accessibility or projector check.
- Imagery rule (owner, Nov 27, 2026, #89): the owner removed "No weapon imagery and no Russian-source propaganda imagery" from `AGENTS.md`. As #89 records it, they want educational diagrams and images while still avoiding spectacle and propaganda. The coding agent worded the rule now in §7 and `AGENTS.md`: "Educational diagrams and images are allowed. No spectacle, such as strike or damage scenes or dramatic effects, and no propaganda imagery, including Russian-source."
- Warning rule (owner, Nov 29, 2026, #88): the rule against warning information covers *live* warning information only. The owner wants the site to support retrospective analysis and the design of future warning systems, so nominal flight times and distances by class, launch area or oblast are in scope. The coding agent worded the rule now in §10 and `AGENTS.md`, and changed the README, footer and Data & Methods sentence from "warning or targeting" to "live warning or targeting". The new work is in #88 and the issues it links.
- Air-defense speeds (owner, Nov 29, 2026, #88): the time bands leave out the S-300 and S-400 speeds, which are published for air defense, as their ranges are left out. The speeds stay in the weapon tables, speed categories and primer. The answer covered only this; it doesn't approve the page's wording, flight profiles or prompt.
- Range and speed page approval (owner, Nov 29, 2026, #88): the owner approved the page as it stood in PR 98: its wording, including the new Data & Methods text; the discussion prompt; the flight-profile statements; its place as a tab of its own, named "Range and speed", with a card of class facts below the charts; and the remaining band ends. Those are a ballistic band whose speeds come from one weapon of four, both maximum or single-point speeds, so its times likely understate real ones, and an aeroballistic fast edge at a Mach 10 the cited page says the Kinzhal "may reach", with Mach converted at sea level. The agent summarized these items and didn't quote the text in full. The approval doesn't record a check of any figure or statement against its source, or an accessibility or projector check.
- Lead-time budget placement (owner, Nov 29, 2026, #96): the warning lead-time budget goes on the Range and speed tab, below its two charts, and is wanted before the lecture. It isn't added to guided mode. The answer doesn't approve its wording.
- Lead-time budget wording approval (owner, Nov 29, 2026, #96): the owner approved the section's new wording as it stood in PR 103, including its Data & Methods trace and changelog entry, and the 500 km starting distance. The coding agent drafted them, summarized the items and didn't quote the text in full. The section offers no published figure for either delay (the issue makes that optional, and the agent didn't search for one). The approval doesn't record an accessibility or projector check. After it, the accessibility check broke the drawing's labels onto two lines and showed a nominal time too short to round as “under 0.1 min” instead of “0 min” ([review](accessibility-review.md#lead-time-budget-96)).
- Source chips approval (owner, Nov 30, 2026, #101): the owner approved the chips as built in PR 114. Each gives only the kind of source and the month it runs to: “Strike reports · to …”, “Official alerts · to …” and “Published weapon figures · checked …”. The full credit and links fold under “Sources and links”, which replaces the visible source lines kept in #58. The date is the source’s, not that of the months shown, and the map keeps its boundary credit on screen. The owner approved this knowing that charts and screenshots no longer show the strike data’s author or license until the fold is opened. The agent reads the fold, Data & Methods and the licenses file as reasonable attribution (rule 10), which isn’t legal advice.
- Numbered citations approval (owner, Nov 30, 2026, #112): the owner approved the numbered citations as built in PR 115, which changes the layout approved on #86, #87 and #88. Each weapon on the primer and each class card on the range and speed page cites with numbered links and has one “Sources for …” list under it. The “Source:” lines and the “Cited from” column are gone, publishers are named in the lists and in “What each source gives”, and “Wikipedia only” stays in words. The approval doesn’t record a check of any figure against its source, or a screen reader, other-browser or print check.
- Tab names (owner, Nov 30, 2026): the tabs drop their letters and read "Attacks", "Defense" and "Alerts". The nav is drawn as tabs, with the three chart tabs set apart from the reference pages (weapon classes, range and speed, Data & Methods). Internal names such as "tab A" in code, tests and docs stay.
- Launch areas (owner, Nov 30, 2026, #93): the owner chose these from options the coding agent put to them in chat, and they lift the Nov 30 deferral for this table only. Build the [launch-area table](../data/reference/launch_areas.md) now; leave seas and compass directions unplaced; and give an aircraft base the origin "unknown" by default, so #94 leaves it out of distances and lists it. The agent chose the rest: the kinds, the places, Wikidata and ISO 3166-2 as sources, and which places count as aircraft bases. Whether a zero lower bound is acceptable stays with #94.
- Launch-area flight times (owner, Nov 30, 2026, #94): the owner had deferred this issue until a project needed it, then asked the coding agent to claim and resolve it, which the agent read, and told the owner it read, as lifting the deferral. From options the agent put to them, the owner chose: the distance for an oblast runs from the nearest to the farthest part of the launch area and the oblast; a pair with a zero lower bound keeps it in the table and is shown only as "up to"; the figures get a page of their own, leaving the range and speed page as approved; and Natural Earth is the source for Russian region and Belarus outlines, including its download.
- Launch-area flight times build (#94; the coding agent's choices, approved below): distances are rounded outward to 10 km, so a pair within 10 km counts as touching; a class lists a launch area only where a report names it with a weapon whose speed the class uses, which keeps other missiles' speeds off places reported only for S-300s or unknown types; speeds and ranges match the range and speed page; a pair partly beyond the longest range keeps its whole spread and is marked; and the page starts with all of a class's launch areas together, so no one place is picked by default, though that view is wide and mostly "up to" for drones.
- Launch-areas page approval (owner, Nov 30, 2026, #94): the owner answered "Yes, approve all" to the coding agent's question about the work in PR 125: the new page's wording, its "Launch areas" name, the related Data & Methods text (with its traces and changelog entry) and license notices, and the agent's choices in the build entry above. The agent summarized these in chat and didn't quote the text in full. The approval doesn't record a check of any distance, coordinate or outline against a source, or an accessibility or projector check.
- Strikes against alerts (owner, Dec 1, 2026, #95): the owner had deferred this issue until a project asked, then asked the coding agent to claim and resolve it, which the agent read, and told the owner it read, as lifting the deferral. After the [audit](data-audit.md#strikes-against-alerts), the agent put four options to them in chat: no chart (its suggestion); typical alert length by oblast, without flight times; alert lengths and nominal times in separate figures; or alert hours in each night's reporting window. The owner answered "Yes, no chart". The audit stays and the issue's two chart items don't apply. The agent summarized the findings in chat; the answer doesn't record that the owner reviewed the audit's verdicts or checked its figures.
- Daytime reports chart approval (owner, Dec 13, 2026, #129): the owner answered "Yes, approve both" to the coding agent's two questions about PR 146: the window for "daytime" alert hours, 08:00 to 18:00 Kyiv time on every day of the week, and the new wording (the note above the chart, the chart's title, headline, subtitle and "How to read", and the Data & Methods text, with its trace and changelog entry). The issue named no window, so the agent chose it, to stand for working and school hours; it isn't the rule that classes a report as daytime. The agent quoted the note in chat and only named the rest. The approval doesn't record an accessibility or projector check.

**Open**
- Weapon drawings (#89): the coding agent drew the five outlines and chose which weapons to draw; the owner hasn't approved them. To decide: the style; the list (Shahed-136, Kh-101, Iskander-M, Kinzhal and Kh-22, one per class); the new wording on the page and in Data & Methods; the imagery rule's wording; and CC BY 4.0 for the drawings.
- Terms of the sources behind the alert data (#26): the dataset is MIT, but it's collected from Telegram channels, including a volunteer one (eTryvoga), whose terms we don't know ([data audit](data-audit.md#alerts-license)). The site used only the official-channel file until #130 added the volunteer chart.
- Sources for the glossary (#24). The owner approved the wording (see Settled) without answering this separately: the general descriptions of weapons, EW and decoys in [terms.ts](../site/src/glossary/terms.ts) have no cited source. Suggested: decide before shipping whether they need citations (§9 Phase 5 asks that numbers trace to a source), alongside the Data & Methods page (#23). The weapon reference sources (#86) [cover some claims about particular weapons](../data/reference/weapons.md#what-these-sources-cover-in-the-glossary), not the general definitions or electronic warfare.
- Intercept-rate months with too few launches (#65): the issue asks for faded or hollow points rather than only gaps. Under 10 launches with an outcome there is no `intercept_rate` (#5), so on the published setting they are hollow markers in a row under each panel, at no rate height. #135 now publishes their rates in a separate column, so a faded point at its rate is possible; that would still change the rule, and is the owner's call.
- Cutoff for the first release (#28): which date it freezes through. The 2026 massive-night bar and labels can change with it.
- Timing (#104): does Jan 13, 2027 still matter as the date the first release should be ready?
- Reach (#104): is this only for the Build for Ukraine 3.0 class, or for later cohorts and hackathons too?
- Forking (#104, #105): should teams use GitHub forks or a template repository? The coding agent assumes forks and has changed no repository settings.
- Stop 9's animation (#22): is pressing the Play button enough, or should a clicker be able to start it?
- Time zone of strike-report times (#95): the daily file doesn't state one for `time_start` and `time_end`. The [alert-matching audit](data-audit.md#strikes-against-alerts) assumes Kyiv time. Matching alerts to nights in a chart would need this checked against source posts.

---

## 12. Roadmap (later)

The student data pack that was listed here is now in scope (§9, #106).

- **Family C (geography):** target oblasts over time, launch-area-to-target flows. Approach corridors are approximate at best.
- **Family D (impact and harm):** join ACLED air/drone-strike events and infrastructure tags by date and oblast. Needs Hosea's ACLED account.
- **Family F:** cost-exchange view with transparent price assumptions; exploratory forecasting of massive strikes.
- **Challenge tie-ins:** once the 3.0 slate is locked, add prompts aimed at the air-raid situational-awareness track. The alert pipeline could also feed the LRAF challenge's regional baseline.
- **Ukrainian translation** for partner universities (KAI, KSE).
- **Reuse for Hack for Ukraine:** the cleaned data pack as a hackathon data challenge.
- **Optional live layer** using the alerts.in.ua API (proxied server-side, within its rate limits) to show current alert status.

---

## 13. References
- CSIS Futures Lab, Russian Firepower Strike Tracker (uses the Kaggle dataset): https://www.csis.org/programs/futures-lab/projects/russian-firepower-strike-tracker-analyzing-missile-attacks-ukraine
- CSIS dashboard, for design reference: https://csis-ilab.github.io/js-missile-tracker
- Kaggle dataset: https://www.kaggle.com/datasets/piterfm/massive-missile-attacks-on-ukraine
- Air raid sirens dataset: https://github.com/Vadimkin/ukrainian-air-raid-sirens-dataset
- alerts.in.ua developer docs: https://devs.alerts.in.ua/
- MDAA Ukrainian War Tracker: https://missiledefenseadvocacy.org/?p=39307
- ISIS monthly Shahed analyses (methodology reference for reporting windows): https://isis-online.org/isis-reports/monthly-analysis-of-russian-shahed-136-deployment-against-ukraine-updated
- KAS/Kyiv Dialogue "Monitor Air War Ukraine" (monthly context and annotation candidates): https://www.kas.de/en/web/ukraine/blickpunkt-ukraine

---

## 14. Prior art and value-add (review, Nov 25, 2026)

**What already exists**
- **CSIS missile tracker** (https://csis-ilab.github.io/js-missile-tracker). Interactive daily and cumulative launches, missile types and intercepts, built on the same Kaggle data. This is the closest existing tool. It has no alert data and doesn't explain the data's limits.
- **KAS / Kyiv Dialogue "Ukraine Air War Monitor"** (Marcus Welsch, Perspectus Analytics). The strongest analysis available: monthly issues on intercept rates by class, record nights and regional patterns, from a database of airstrikes on civilian targets since autumn 2022. Published as a monthly write-up, so you can't explore it.
- **Static chart stories.** The Kyiv Independent's "chart of the week" and Texty's "four years in five graphs" (alerts, Shaheds, missiles, air-defense effectiveness).
- **Alerts (family E is largely covered).** The Ukrainian Council of Shopping Centers publishes an interactive monthly map of alert duration by region since Feb 24, 2022. Sites like alerts.in.ua, air-alarms.in.ua, neptun.in.ua and alarmmap.online offer statistics and district-level history.

**Where our version adds value**
1. **Strikes and alerts joined in one place.** Nothing found connects attack volume to the time civilians spend under alert, which is the most relevant link for a civil-defense class.
2. **Something to build on** (replaces the review's point about a lecture walkthrough, Nov 29, 2026): a forkable pipeline and site with the data caveats built into the code. The review didn't check whether existing tools offer this.
3. **Data limits up front.** This matters more now: since August 2026, the Air Force has only partially published cruise and ballistic data, so KAS says reliable missile deployment and interception statements aren't possible. Teaching students to notice gaps like this is valuable in itself.
4. **A reusable data asset.** A cleaned strikes + alerts dataset could feed the student data pack, a Hack for Ukraine data challenge, an LRAF regional baseline and future editions of the class.

**Where it doesn't add much**
- As a public resource, it won't beat CSIS or KAS on depth or freshness.

**Implication for scope.** If built, lean into (1)–(4). Treat the alert map and the intercept charts as context rather than the main story, and link out to CSIS, KAS and the UCSC map from the Methods page.

