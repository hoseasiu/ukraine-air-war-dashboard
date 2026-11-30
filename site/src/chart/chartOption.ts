/** A checkbox among a chart's controls, with a short note beside it. */

/** The label every same-scale checkbox uses. */
export const SAME_SCALE = "Same scale on every panel";

export interface ChartOption {
  element: HTMLElement;
  input: HTMLInputElement;
}

export function chartOption(
  text: string,
  note: string,
  checked: boolean,
  onChange: (checked: boolean) => void,
): ChartOption {
  const element = document.createElement("div");
  element.className = "chart-option";
  const label = document.createElement("label");
  const input = document.createElement("input");
  input.type = "checkbox";
  input.checked = checked;
  input.addEventListener("change", () => onChange(input.checked));
  label.append(input, ` ${text}`);
  const aside = document.createElement("span");
  aside.className = "chart-option-note";
  aside.textContent = note;
  element.append(label, aside);
  return { element, input };
}
