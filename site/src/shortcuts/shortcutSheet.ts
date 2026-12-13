/**
 * The keyboard shortcut sheet (#100): a modal dialog that "?" opens on every
 * page. A one-character shortcut has to be one the reader can turn off (WCAG
 * 2.1.4), so the sheet has a checkbox for that, and the footer has a button
 * that opens it either way.
 */
import { opensSheet, SHORTCUT_GROUPS } from "./shortcutData.ts";
import "./shortcuts.css";

/** Set to "off" once the reader turns the "?" key off. */
const STORE = "shortcut-key";

function create<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = ""): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

// Storage can be blocked. The choice then lasts until the page is reloaded.
function storedOn(): boolean {
  try {
    return window.localStorage.getItem(STORE) !== "off";
  } catch {
    return true;
  }
}

function store(on: boolean): void {
  try {
    if (on) window.localStorage.removeItem(STORE);
    else window.localStorage.setItem(STORE, "off");
  } catch {
    // Kept for this visit only.
  }
}

/** Where focus should return to. Opening the dialog closes a popover, hiding what was focused in it. */
function returnTarget(): HTMLElement | null {
  const focused = document.activeElement;
  if (!(focused instanceof HTMLElement)) return null;
  const box = focused.closest("[popover]");
  return box ? document.querySelector<HTMLElement>(`[popovertarget="${box.id}"]`) : focused;
}

/** Adds the sheet, its "?" key and its button to the page. */
export function installShortcutSheet(footer: HTMLElement): void {
  let keyOn = storedOn();
  let opener: HTMLElement | null = null;

  const dialog = create("dialog", "shortcut-sheet");
  const heading = create("h2", "", "Keyboard shortcuts");
  heading.id = "shortcut-sheet-title";
  dialog.setAttribute("aria-labelledby", heading.id);

  const close = create("button", "shortcut-close", "Close");
  close.type = "button";
  close.autofocus = true;
  close.addEventListener("click", () => dialog.close());

  const top = create("div", "shortcut-top");
  top.append(heading, close);
  dialog.append(top);

  const groups = create("div", "shortcut-groups");
  for (const group of SHORTCUT_GROUPS) {
    const list = create("dl");
    for (const { keys, does } of group.shortcuts) {
      const term = create("dt");
      // Spaces between the keys, so a screen reader doesn't run them together.
      term.append(...keys.flatMap((key, i) => [...(i > 0 ? [" "] : []), create("kbd", "", key)]));
      list.append(term, create("dd", "", does));
    }
    const section = create("section");
    section.append(create("h3", "", group.heading), list);
    groups.append(section);
  }
  dialog.append(groups);

  const toggle = create("input");
  toggle.type = "checkbox";
  toggle.checked = keyOn;
  toggle.addEventListener("change", () => {
    keyOn = toggle.checked;
    store(keyOn);
  });
  const label = create("label", "shortcut-toggle");
  label.append(toggle, " Open this list when I press ?");
  dialog.append(label);
  document.body.append(dialog);

  function open(): void {
    if (dialog.open) return;
    opener = returnTarget();
    dialog.showModal();
  }
  dialog.addEventListener("close", () => {
    if (opener?.isConnected) opener.focus({ preventScroll: true });
    opener = null;
  });
  // A new page takes focus itself, which it can't while the dialog is modal.
  // main.ts installs the sheet first, so this runs before the router's listener.
  window.addEventListener("hashchange", () => {
    opener = null;
    dialog.close();
  });

  window.addEventListener("keydown", (event) => {
    if (!keyOn || !opensSheet(event, event.target instanceof HTMLElement ? event.target : null)) return;
    event.preventDefault();
    open();
  });

  const button = create("button", "shortcut-open", "Keyboard shortcuts");
  button.type = "button";
  button.setAttribute("aria-haspopup", "dialog");
  button.addEventListener("click", open);
  const line = create("p");
  line.append(button);
  footer.append(line);
}
