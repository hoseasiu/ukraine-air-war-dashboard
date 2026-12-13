/**
 * The two definition settings (#135): the massive-night percentile on the
 * attacks tab and the minimum launches for an intercept rate on the defense
 * tab. Like the filters, they're kept in the URL's query string and written only
 * when they differ from the published value:
 *
 *   ?massive=90&minimum=5
 *
 * They aren't filters: they change what a label means, not what is shown, so the
 * filters' Reset leaves them. Guided mode never reads them.
 *
 * No DOM or Vite imports here, so Node can test this file directly.
 */
export interface Setting {
  /** The query parameter. */
  param: "massive" | "minimum";
  published: number;
  min: number;
  max: number;
}

export const MASSIVE_SETTING: Setting = { param: "massive", published: 95, min: 80, max: 99 };
export const MINIMUM_SETTING: Setting = { param: "minimum", published: 10, min: 2, max: 30 };

/** Anything that isn't a whole number in range reads as the published value. */
export function readSetting(search: string, { param, published, min, max }: Setting): number {
  const text = new URLSearchParams(search).get(param);
  const value = text !== null && /^\d+$/.test(text) ? Number(text) : NaN;
  return value >= min && value <= max ? value : published;
}

/** `search` with the setting written, keeping every other parameter. Returns "" or a string from "?". */
export function settingSearch(search: string, setting: Setting, value: number): string {
  const params = new URLSearchParams(search);
  if (value === setting.published) params.delete(setting.param);
  else params.set(setting.param, String(value));
  const query = params.toString().replaceAll("%2C", ",");
  return query ? `?${query}` : "";
}
