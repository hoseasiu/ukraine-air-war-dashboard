/**
 * Generic discussion prompts for tabs and guided stops (plan §7). They aren't
 * tied to any course challenge. The owner approved this wording on Nov 25, 2026
 * (#24); a change to it needs their review again.
 */

/** The three examples in plan §7, in the plan's words. */
const WARNING_SYSTEM =
  "If you were designing a warning system, what does the alert-hours map tell you about false-alarm cost?";
const HIDDEN_DATA = "What would you need to know that this data hides?";
const MISLEADING_RATE = "Why might intercept rate be a misleading metric?";

/** Keyed by page id (pages.ts). */
export const TAB_PROMPTS = {
  attacks: [
    "To compare two months of attacks, what would you want to know besides the number of weapons launched?",
    HIDDEN_DATA,
  ],
  defense: [
    MISLEADING_RATE,
    "What would you need to measure to tell whether a larger salvo is harder to defend against than a smaller one?",
  ],
  alerts: [WARNING_SYSTEM, "Who might experience the same number of alert hours very differently, and why?"],
} satisfies Record<string, string[]>;

/**
 * The range and speed page (#88). The owner approved it on Nov 29, 2026,
 * separately from the approval at the top of this file; a change needs their
 * review again.
 */
export const FLIGHT_PROMPTS = [
  "A warning system has to handle both a slow drone wave and a ballistic missile. How should its alert areas and " +
    "lead times differ?",
];

/**
 * For the stops in plan §5 that call for discussion: the two pauses (6 and 8)
 * and the closing stop (12). #21 and #22 attach them to the real stops.
 */
export const STOP_PROMPTS = {
  rhythm: ["Do you see a pattern? What would make you doubt it?"],
  saturation: ["Besides salvo size, what else could differ between a large night and a small one?"],
  closing: [WARNING_SYSTEM, HIDDEN_DATA, MISLEADING_RATE],
} satisfies Record<string, string[]>;

/**
 * Under the scatter of gaps before massive nights (#134). The owner approved it
 * on Dec 13, 2026; a change needs their review again.
 */
export const GAP_SIZE_PROMPTS = [
  "If larger massive nights seemed to follow longer gaps, one reading would be that weapons were being saved up. " +
    "What other explanations could produce the same pattern, and what would you need to tell them apart?",
];
