import assert from "node:assert/strict";
import { test } from "node:test";
import { citationNumbers } from "../src/weapons/citationNumbers.ts";

test("a page keeps one number, and the list is in number order", () => {
  const numbers = citationNumbers<{ id: string }>();
  const [a, b, c] = [{ id: "a" }, { id: "b" }, { id: "c" }];
  assert.deepEqual([b, a, b, c, a].map(numbers.numberOf), [1, 2, 1, 3, 2]);
  assert.deepEqual(numbers.list(), [b, a, c]);
});

test("each block counts from one", () => {
  const first = citationNumbers<{ id: string }>();
  first.numberOf({ id: "a" });
  assert.equal(citationNumbers<{ id: string }>().numberOf({ id: "b" }), 1);
});
