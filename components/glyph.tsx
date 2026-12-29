import { createElement } from "react";
// The unbundled UI tests would otherwise load the entire icon catalog.
import AiBrain01Icon from "@hugeicons/core-free-icons/AiBrain01Icon";
import AiChipIcon from "@hugeicons/core-free-icons/AiChipIcon";
import ArrowDown02Icon from "@hugeicons/core-free-icons/ArrowDown02Icon";
import ArrowUp02Icon from "@hugeicons/core-free-icons/ArrowUp02Icon";
import Clock01Icon from "@hugeicons/core-free-icons/Clock01Icon";
import Coins01Icon from "@hugeicons/core-free-icons/Coins01Icon";
import DatabaseRestoreIcon from "@hugeicons/core-free-icons/DatabaseRestoreIcon";
import MessageSquareReplyIcon from "@hugeicons/core-free-icons/MessageSquareReplyIcon";

/**
 * Icons rendered straight from `@hugeicons/core-free-icons`, the set BB's own
 * icons come from. BB's `Icon` only knows the small subset BB registered, and
 * a name outside it silently renders as a ⚡ (Zap) — "Sparkles", "Coins" and
 * "Cpu" are some it lacks — so anything beyond that subset is drawn here. The
 * bundler keeps only the icons imported above. BB's `Icon` is still used for
 * the everyday controls (✕, ✓, chevrons, spinner) so they match the rest of BB.
 */
type GlyphData = readonly (readonly [string, { readonly [attribute: string]: string | number }])[];

export function Glyph({ icon, className }: { icon: GlyphData; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      {icon.map(([tag, attributes], index) => createElement(tag, { ...attributes, key: index }))}
    </svg>
  );
}

/** What each glyph stands for in this plugin. */
export const GLYPHS = {
  followUps: MessageSquareReplyIcon,
  time: Clock01Icon,
  tokens: Coins01Icon,
  /** Sent to the model (↑). */
  input: ArrowUp02Icon,
  cached: DatabaseRestoreIcon,
  /** Received from the model (↓). */
  output: ArrowDown02Icon,
  reasoning: AiBrain01Icon,
  model: AiChipIcon,
} as const;

export type GlyphName = keyof typeof GLYPHS;
