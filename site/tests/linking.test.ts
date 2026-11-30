import assert from "node:assert/strict";
import test from "node:test";
import { rankAreas, type MapRow } from "../src/alerts/alertData.ts";
import { placeMarkers } from "../src/annotations/markerLayout.ts";
import { cellOutline, monthLinks } from "../src/chart/monthLink.ts";
import { equalRateLayout, hasTwoSizes, rateLayout, withHeadroom } from "../src/defense/ratePanels.ts";
import { draggedMonths, monthAt } from "../src/strikes/monthDragData.ts";
import { CLASS_IDS } from "../src/theme/classStyles.ts";

const months = ["2024-01", "2024-02", "2024-03", "2024-04"];
const classes = CLASS_IDS.filter((id) => id !== "mixed");

test("a drag picks the months under its ends, in either direction, and stops at the axis", () => {
  assert.equal(monthAt(100, 100, 500, months), "2024-01");
  assert.equal(monthAt(299, 100, 500, months), "2024-02");
  assert.equal(monthAt(500, 100, 500, months), "2024-04");
  assert.deepEqual(draggedMonths(350, 210, 100, 500, months), { from: "2024-02", to: "2024-03" });
  assert.deepEqual(draggedMonths(-50, 900, 100, 500, months), { from: "2024-01", to: "2024-04" });
});

test("a month on one chart is marked on every drawing on the page, and replaced drawings are forgotten", () => {
  const links = monthLinks();
  const seen: [string, string | null][] = [];
  // A chart registers its drawing before the drawing is on the page.
  const first = { isConnected: false };
  const second = { isConnected: false };
  links.add(first, (month) => seen.push(["first", month]));
  links.add(second, (month) => seen.push(["second", month]));
  links.show(null);
  assert.deepEqual(seen, [], "nothing is told before it's on the page");
  assert.equal(links.size, 2, "and it isn't forgotten");

  first.isConnected = second.isConnected = true;
  links.show("2024-02");
  assert.deepEqual(seen, [["first", "2024-02"], ["second", "2024-02"]]);

  first.isConnected = false;
  links.add({ isConnected: false }, () => {});
  assert.equal(links.size, 2);
  links.show(null);
  assert.deepEqual(seen.at(-1), ["second", null]);
});

test("the outline of a month's squares leaves out the sides they share", () => {
  assert.equal(cellOutline([], 10), "");
  const two = cellOutline([{ x: 0, y: 0 }, { x: 0, y: 10 }], 10);
  assert.equal(two.match(/M/g)!.length, 6);
  assert.ok(!two.includes("M0,10h10"));
});

const row = (name: string, hours: number | null) => ({ oblast: name, name, hours }) as MapRow;

test("the ranked list runs from most hours to fewest, ties share a place, and excluded areas have none", () => {
  const ranked = rankAreas([row("D", 5), row("Z", null), row("B", 9), row("C", 5), row("A", 0), row("E", null)]);
  assert.deepEqual(
    ranked.map(({ rank, row }) => [rank, row.name]),
    [[1, "B"], [2, "C"], [2, "D"], [4, "A"], [null, "E"], [null, "Z"]],
  );
});

test("equal panels are all one size and keep their kind, large ones first", () => {
  assert.ok(hasTwoSizes(classes));
  assert.ok(!hasTwoSizes(["ballistic", "aeroballistic"].filter((id) => classes.includes(id as never)) as never));
  for (const width of [480, 700, 1200]) {
    const { panels, height } = equalRateLayout(classes, width);
    assert.equal(panels.length, classes.length);
    assert.equal(new Set(panels.map((p) => `${p.width}x${p.height}`)).size, 1);
    assert.ok(panels.every((p) => p.left + p.width <= width && p.top + p.height <= height));
    assert.deepEqual(panels.map((p) => p.large).slice(0, 2), [true, true]);
    assert.equal(panels.filter((p) => p.large).length, 2);
  }
});

test("room for markers goes on the top row only, and moves the other rows down by as much", () => {
  const before = rateLayout(classes, 1200);
  const after = withHeadroom(before, 40);
  assert.equal(after.height, before.height + 40);
  before.panels.forEach((panel, index) => {
    const moved = after.panels[index]!;
    if (panel.top === 0) assert.deepEqual([moved.top, moved.height], [0, panel.height + 40]);
    else assert.deepEqual([moved.top, moved.height], [panel.top + 40, panel.height]);
  });
});

test("a narrow panel puts close markers in more rows, with the same numbers", () => {
  const events = ["2024-01-05", "2024-04-05", "2024-04-20"].map((date) => ({ date }) as never);
  const wide = placeMarkers(events, months);
  const narrow = placeMarkers(events, months, 6);
  assert.deepEqual(wide.map((m) => m.row), [0, 0, 1]);
  assert.deepEqual(narrow.map((m) => m.row), [0, 1, 2]);
  assert.deepEqual(narrow.map((m) => m.number), wide.map((m) => m.number));
});
