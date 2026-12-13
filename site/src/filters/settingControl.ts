/** A slider for one definition setting, which keeps its value in the URL (definitions.ts). */
import { readSetting, settingSearch, type Setting } from "./definitions.ts";
import "./filters.css";

function create<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = ""): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

export interface SettingControl {
  setting: Setting;
  label: string;
  /** What the slider changes, under it. */
  note: string;
  /** A value in words, such as "95th percentile". */
  format(value: number): string;
  /** Called after a change, once the URL is written. */
  onChange(value: number): void;
}

export function settingControl({ setting, label, note, format, onChange }: SettingControl): HTMLElement {
  const start = readSetting(window.location.search, setting);
  const box = create("div", "definition-setting");
  const name = create("label", "", label);
  const slider = create("input");
  slider.type = "range";
  slider.id = `setting-${setting.param}`;
  name.htmlFor = slider.id;
  slider.min = String(setting.min);
  slider.max = String(setting.max);
  slider.step = "1";
  slider.value = String(start);
  const output = create("output");
  output.htmlFor.add(slider.id);
  const reset = create("button", "", `Use the published value (${format(setting.published)})`);
  reset.type = "button";
  const explanation = create("p", "", note);
  explanation.id = `${slider.id}-note`;
  slider.setAttribute("aria-describedby", explanation.id);

  function show(value: number): void {
    const words = `${format(value)} (${value === setting.published ? "published" : "your setting"})`;
    output.textContent = words;
    slider.setAttribute("aria-valuetext", words);
    // Only marked, not disabled, so pressing it doesn't drop focus to the page.
    reset.setAttribute("aria-disabled", String(value === setting.published));
  }

  function apply(value: number): void {
    const { pathname, search, hash } = window.location;
    window.history.replaceState(window.history.state, "", pathname + settingSearch(search, setting, value) + hash);
    show(value);
    onChange(value);
  }

  // Dragging only updates the words; the charts redraw when the thumb is let go, or at each arrow key.
  slider.addEventListener("input", () => show(Number(slider.value)));
  slider.addEventListener("change", () => apply(Number(slider.value)));
  reset.addEventListener("click", () => {
    if (slider.value === String(setting.published)) return;
    slider.value = String(setting.published);
    apply(setting.published);
  });

  show(start);
  const row = create("div", "definition-setting-row");
  row.append(name, slider, output, reset);
  box.append(row, explanation);
  return box;
}
