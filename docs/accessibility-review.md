# Accessibility, projector, Zoom and performance review

The #25 review, done Nov 26, 2026, on `main` at `0999b4e` plus the fixes listed below. It's a record of what was checked, not a conformance certificate.

## Physical checks

| Check | Status |
|---|---|
| Zoom screen-share | **Assumed to pass, on the owner's instruction (Nov 26, 2026). Nobody performed or observed it in this review.** |
| Projector | **Passed, as reported by the owner (Nov 26, 2026).** This review didn't observe it. The report didn't give the screen resolution or which build was shown. |

## Method

A production build, run in the Claude desktop app's built-in (Chromium) browser:

- Scripts run in the page on tabs A, B, E and Data & Methods, and on the guided stops: HTML text contrast, SVG text contrast against the page behind the chart (not against marks drawn under the text), names of controls, duplicate ids and broken id references, heading order, target size and unlabelled images. The tabs were also checked with every table shown and every notes section open.
- Layout at 320 px wide (reflow), at 320 px with WCAG text spacing (tabs and stops 1 and 9), and focus visibility at 640 × 360. Guided stops were also measured at 1280 × 720 and 1920 × 1080.
- Chart, line and period colors computed against white.
- Spot checks with the keyboard (skip link, arrow keys on a chart's points), and scripted checks that focus isn't lost when a control redraws the page or hidden behind the sticky filter bar.
- Source review of the tooltips, glossary popovers, filter panel, map animation and guided engine.

axe-core and other audit tools weren't used.

## Results

After the fixes, these checks found no WCAG 2.2 AA failure.

| Area | Result |
|---|---|
| Keyboard | Controls are native elements or buttons. A chart's points are one tab stop with arrow keys. No focus loss in the scripted check. Outside the skip link, which appears on focus, the one element the script flagged as hidden was a table taller than the window, which its sample points missed. |
| Tables and text alternatives | Each chart on the tabs offers a table, with a caption and headers, and has a text description. The drawings are hidden from screen readers. |
| Contrast | No text below the minimum in the scripted check. Class, comparison and period colors are at least 3:1 on white. The lightest steps of the calendar and map scales are below that; their cells and areas are outlined, and their figures are in tooltips and tables. |
| Reduced motion | By source review only: the map's Play button is hidden and a note says why, a change of setting stops playback, and a global rule cuts CSS animation and transitions. The setting couldn't be emulated. |
| Target size | Controls under 24 px have either a larger clickable label or enough space around them. Chart point buttons are 24 px. Links and terms inside text are exempt. |
| Reflow | Failed in three places, now fixed. Charts and data tables scroll sideways within their own area, which the criterion allows. |

## Fixed

| Finding | Criterion | Fix |
|---|---|---|
| At 320 px, the guided Next button ran off the right edge. | 1.4.10 Reflow | Back and Next shrink on the narrowest screens. |
| At 320 px, stop 11's points were 480 px wide, so the page scrolled sideways. | 1.4.10 Reflow | The grid's minimum width can't exceed the screen. The same guard is on stop 1's grid. |
| At 320 px, the filter panel scrolled sideways once the oblast list was in it. | 1.4.10 Reflow | The same guard on the oblast grid. |
| The calendar's outline for "No night in the data" was about 2.2:1. | 1.4.11 Non-text contrast | Darkened to about 3.4:1. |

## Filed

- #84: some guided stops need scrolling at 1920 × 1080 and 1280 × 720. This isn't a WCAG failure.

## Loading

- **Budget:** the pipeline's count of data and font is 1,338,916 bytes, under the 2,000,000-byte limit.
- **What the page loads:** HTML, one script (1,452,159 bytes, with the data built in), one stylesheet (28,941) and one font (28,872): about 1.51 MB before compression. Nothing else is requested, and no data is fetched.
- **Over the network:** the public preview, still on the build before these fixes, served gzip. The HTML, script and stylesheet were 277,527 bytes on the wire. With the font, that's about 306 KB.
- **Slow connection:** not throttled or timed. By arithmetic, 306 KB takes about 1.5 s at 1.6 Mbit/s, before latency and processing. Classroom Wi-Fi shared by many devices could be slower.
- **Local timing:** the built page's load event fired at about 0.5 s from a local server. Most later page changes took under 0.4 s. One first visit to stop 9 took 1.8 s; repeat visits took under 30 ms.

## Not checked

- A screen reader (three items were checked later, see [#122](#preview-note-tile-figures-and-tabs-122)).
- Firefox, Safari, touch devices, forced colors (the tabs were checked later, see [#122](#preview-note-tile-figures-and-tabs-122)) and printing.
- A real projector and Zoom, by this review (see [Physical checks](#physical-checks)).

## Lead-time budget (#96)

Checked Nov 29, 2026, after the review above, on the warning lead-time budget on the Range and speed page only. A production build in the Claude desktop app's built-in (Chromium) browser. axe-core and other audit tools weren't used.

- **Scripted, in the section:** HTML and SVG text contrast (SVG text against the page behind the chart), control names and target size, with the starting values, delays set, input errors, and the table and notes open. No failures. The same states had no duplicate ids or broken id references on the page.
- **Text fit:** each of the five classes at 1 km and at its longest range, with delays unset, zero or small, and 600 minutes each. At 320 px and 1280 px, with and without WCAG text spacing, and at 1280 px with the root text size set to 38px (about double). No SVG text was cut off or overlapping, no text was under the contrast minimum and the page didn't scroll sideways.
- **Keyboard, at 640 × 360:** Tab went from the class box through the other boxes, the table button, the chart's point and the notes. Each stayed on screen with a visible outline or ring. Escape closed the chart's tooltip. An arrow key moving between the two points was checked on the dev server.
- **Fixed:** with text spacing at 320 px, the drawing's longer labels were cut off (1.4.12). Each is now two lines. A very short nominal time also read as "0 min"; it now reads "under 0.1 min".
- **Not checked:** a screen reader, including how often the result sentence, a live region, is read while typing; Firefox, Safari, touch devices, forced colors, printing and a projector.
- **Seen on the same page, fixed later (#109):** with text spacing at 320 px, some text was also cut off in the range chart and the nominal time chart. With it, some range chart names and "slowest" labels were cut off at 1280 px too. Long names now wrap earlier, and the time chart leaves more room for its edge labels. Rechecked Nov 29, 2026, on the dev server in the same browser, at 320, 600, 768, 900, 980 and 1280 px wide, with and without WCAG text spacing: comparing each SVG text box with its chart's, with 2.5 px of tolerance for the empty space in text boxes, no text in either chart was cut off or overlapping, and the page didn't scroll sideways.

## Preview note, tile figures and tabs (#122)

Checked Dec 13, 2026, after the reviews above, in a headless Chrome driven by script, on the dev server. Forced colors was Chrome's emulation, not Windows High Contrast itself. The screen-reader results are from NVDA 2026.3.2 in Chrome, run the same day with keys sent by script and speech read from its log, not listened to.

| Item | Result |
|---|---|
| Preview note | Failed: NVDA read it before the site's title. Fixed: it follows the title and has the note role. |
| Tile figures | Failed: NVDA read a tile's number and what it counts as separate lines. Fixed: it reads them as one line. Putting both in one paragraph wasn't enough. |
| Current tab, forced colors, light and dark | Failed: every tab got a top bar, so the current one hardly stood out. Fixed: only the current tab has a frame. |
| Current tab, Windows High Contrast | Windows' black contrast theme turned on, with nothing emulated, in Chrome at 1280 and 375 px: only the current tab has a frame. |
| Current tab, NVDA | Read as “current page” when Tab reaches it. |
| Tabs by keyboard at 375 and 320 px | Failed: a partly hidden tab didn't scroll into view on focus. Fixed: Tab and Shift+Tab show each tab in full. |

Not checked: VoiceOver, and Windows' other contrast themes.
