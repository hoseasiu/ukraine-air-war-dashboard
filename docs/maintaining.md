# Maintaining the upstream repository

These rules are for work on [hoseasiu/ukraine-air-war-dashboard](https://github.com/hoseasiu/ukraine-air-war-dashboard), the repository that forks start from. They add to [AGENTS.md](../AGENTS.md), whose hard rules apply too. **A fork run as its own project can ignore or delete this file** ([forking guide](forking.md)).

## Needs the owner

Issues labeled `needs:owner` need a decision, sign-off or manual step from the repo owner. Do the preparatory work, put the specific question on the issue, and leave it open. Don't record a sign-off that hasn't happened. This covers the weapon-class taxonomy, the "massive" definition, the three comparison oblasts, guided-stop captions, the annotation list, license changes, going public, the snapshot cutoff and cutting a release.

## Approved wording and choices

Only the owner can change these. The decision log in [plan.md](plan.md#11-decisions) records each approval and what it covered.

- **Summary tiles and headlines** (#69): the owner approved the tiles, their notes and the headline wording. Changing any of them needs their review again.
- **Year-earlier tile figures** (#120): the owner chose them over sparklines but hasn’t yet approved their wording or the line under the tiles, which are drafts until then. The same-scale and ranked-list wording on the range and speed page and elsewhere (#120) is also unreviewed.
- **Gap scatter and definition sliders** (#134, #135): the owner approved the sliders and their notes and ranges, the scatter and its wording, prompt and year colors, and the Data & Methods section, including which readings it tests and at what values. Changing any of them needs their review again.
- **Guided stops:** the owner approved the titles and captions of stops 1–6 (#21) and 7–12, with stop 7's definition and stop 11's points (#22). Changing any of them needs their review again, and new ones are drafts until they approve them.
- **Weapon primer:** the owner hasn't approved the drawings yet (#89). The owner approved the primer’s earlier wording and Data & Methods text (#86, #87), not the drawings’ text (#89). Changing either needs their review again.
- **Source chips** (#101): the owner approved the chips, their wording and the “Sources and links” fold. Changing any of them needs their review again. The map’s boundary credit stays on screen.
- **Numbered citations** (#112): the owner approved the markers and per-block source lists on the weapon-class and range and speed pages. Changing that layout needs their review again.
- **Range and speed page** (#88): the owner approved the page, its wording, the flight profiles, the prompt and the band ends. Changing any of them needs their review again.
- **Shahed-type flight profiles by period** (#153): the owner approved showing altitude figures, the sources with the note beside the drawing, and the drawing, its wording, its Data & Methods text and changelog entry. Changing any of them needs their review again.
- **Launch-areas page** (#94): the owner approved the page, its wording, its tab name, its Data & Methods text and license notices, and its rules: 10 km outward rounding, “up to” for a zero lower bound, which launch areas each class lists, how out-of-range pairs show, and starting on all launch areas together. Changing any of them needs their review again.
- **Lead-time budget** (#96): the owner approved its place, wording and 500 km starting distance. Changing any of them needs their review again.
- **Monthly launch chart in guided mode** (#21): guided stops 2 and 3 use the stacked chart as the owner approved them. Changing that needs their review.
- **Daytime reports chart** (#129): the owner approved the note, the chart’s wording, its Data & Methods text and the 08:00 to 18:00 alert window. Changing any of them needs their review again.
- **Volunteer alert chart and August flag** (#130): the owner approved the two new badges, the volunteer chart’s wording, the Data & Methods text and changelog entry, the Alerts tab notes, and the daytime chart’s new end marker. Changing any of them needs their review again.
- **Weather and moonlight chart** (#131): the owner approved the chart, its groups and wording, its Data & Methods text, the 18:00 to 09:00 window and the near-freezing rule. Changing any of them needs their review again.
- **Keyboard shortcut sheet** (#100): the owner approved its wording, the footer button and the checkbox. Changing any of them needs their review again. A new key handler may add a line, which is a draft until they approve it.
- **Comparison oblasts** (#22): the owner picked the three in `DEFAULT_COMPARISON`. Changing them needs their review.
- **Data & Methods:** its “don't cite it yet” sentence goes when the preview note does (#27).

## Deployment

The site is public at <https://hoseasiu.github.io/ukraine-air-war-dashboard/> as an early preview. [deploy.yml](../.github/workflows/deploy.yml) publishes it on every push to `main` that touches the site, its data or `LICENSE`, so **merging such a change deploys it**. The preview note at the top of `site/index.html` stays until the owner says to remove it (#27).

[deploy.yml](../.github/workflows/deploy.yml) and [dependency-graph.yml](../.github/workflows/dependency-graph.yml) run only in the upstream repository.

## Working on issues

Several sessions may run at once from separate worktrees.

1. Pick an issue under "Ready to start" in [#152](https://github.com/hoseasiu/ukraine-air-war-dashboard/issues/152), the generated dependency list: open, all blockers closed, and no `agent:in-progress`. It leaves out issues opened by outsiders (rule 12). It can lag behind, so confirm on the issue itself. Check the file-overlap risks in [DEPENDENCIES.md](../DEPENDENCIES.md).
2. Claim it before writing code: add the `agent:in-progress` label, assign yourself, and comment with your branch name.
3. Branch from `main` as `claude/issue-<N>-<slug>`.
4. After the first real commit, push and open a draft PR with `Closes #N` in the body.
5. In the PR, say what you verified and what you didn't. Check each "Done when" item in the issue.
6. If you stop without finishing, remove the label and assignee, and comment with the reason and where the work is.

If you find new work, open an issue. Record each dependency as a GitHub "blocked by" link ([how](../DEPENDENCIES.md#changing-a-dependency)), not in issue text or a doc. Don't edit #152.

## Dependency graph commands

| Command | What it does |
|---|---|
| `python .github/scripts/dependency_graph.py --dry-run` | Prints the body of the generated dependency issue (#152). Without `--dry-run`, updates it. Needs `gh`. |
| `python -m unittest discover -s .github/scripts` | Tests the dependency-graph script. CI runs it. |

## The owner's machine

The owner develops on Windows, where `make` isn't installed. Python 3.12, `uv` and Node 22 are installed.
