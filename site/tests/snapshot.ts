/**
 * Where the committed tables end, read from their headers, so that a data
 * refresh doesn't fail tests that aren't about the dates. Rules that really are
 * fixed, such as the missile restriction or where a source begins, stay written
 * out in the tests.
 */
import { readFileSync } from "node:fs";
import { monthFromNumber, monthNumber } from "../src/filters/state.ts";

const header = (name: string): { first_day: string; last_day: string } =>
  JSON.parse(readFileSync(new URL(`../../data/processed/${name}`, import.meta.url), "utf8"));

export const STRIKE_LAST_DAY = header("monthly_by_class.json").last_day;
export const STRIKE_LAST_MONTH = STRIKE_LAST_DAY.slice(0, 7);
export const ALERT_LAST_DAY = header("alert_hours_monthly.json").last_day;
export const ALERT_LAST_MONTH = ALERT_LAST_DAY.slice(0, 7);
/** The later of the two: an upper end that leaves no committed month out. */
export const LAST_MONTH = STRIKE_LAST_MONTH > ALERT_LAST_MONTH ? STRIKE_LAST_MONTH : ALERT_LAST_MONTH;

/** The month `count` months after `month`, or before it if negative. */
export const shiftMonth = (month: string, count: number): string => monthFromNumber(monthNumber(month) + count);

/** Every month from `first` through `last`. */
export const monthSpan = (first: string, last: string): string[] =>
  Array.from({ length: monthNumber(last) - monthNumber(first) + 1 }, (_, index) => shiftMonth(first, index));
