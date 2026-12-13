import assert from "node:assert/strict";
import { test } from "node:test";

import { opensSheet, SHORTCUT_GROUPS, type KeyPress } from "../src/shortcuts/shortcutData.ts";

const press = (change: Partial<KeyPress> = {}): KeyPress => ({
  key: "?",
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  repeat: false,
  defaultPrevented: false,
  ...change,
});

test("? opens the sheet from the page and from controls that take no text", () => {
  assert.ok(opensSheet(press(), null));
  assert.ok(opensSheet(press(), { tagName: "BODY" }));
  assert.ok(opensSheet(press(), { tagName: "BUTTON" }));
  assert.ok(opensSheet(press(), { tagName: "INPUT", type: "range" }));
  assert.ok(opensSheet(press(), { tagName: "INPUT", type: "checkbox" }));
});

test("? is left to anything that takes typing", () => {
  for (const type of ["text", "number", "search", "month", undefined]) {
    assert.ok(!opensSheet(press(), { tagName: "INPUT", type }), String(type));
  }
  assert.ok(!opensSheet(press(), { tagName: "TEXTAREA" }));
  assert.ok(!opensSheet(press(), { tagName: "SELECT" }));
  assert.ok(!opensSheet(press(), { tagName: "DIV", isContentEditable: true }));
});

test("handled, held, modified and other keys don't open the sheet", () => {
  for (const change of [
    { key: "/" },
    { defaultPrevented: true },
    { repeat: true },
    { ctrlKey: true },
    { metaKey: true },
    { altKey: true },
  ]) {
    assert.ok(!opensSheet(press(change), null), JSON.stringify(change));
  }
});

test("every group lists keys and what they do", () => {
  for (const { heading, shortcuts } of SHORTCUT_GROUPS) {
    assert.ok(heading && shortcuts.length > 0);
    for (const { keys, does } of shortcuts) assert.ok(keys.length > 0 && does, heading);
  }
});
