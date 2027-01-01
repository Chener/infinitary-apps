import type { RailSide } from "@shared/plugins/manifest";

/** Visible direct rail children that occupy space, including the rail's own controls. */
export const RAIL_CONTENTS_SELECTOR =
  "[data-rail] > :is([data-side-panel], [data-create-panel-slot], [data-rail-more]):not([hidden])";

/** The physical readings of one shown panel, in display order. */
export type RailRoomPanel = {
  id: string;
  end: "top" | "bottom";
  header: number;
  body: number;
  collapsed: boolean;
  pinned: boolean;
  /** The rail's newest explicit expand, which folds after every other panel. */
  newest?: boolean;
};

/** The panels a rail folds to their headers, and the ones it hides into its More row. */
export type RailRoom = { folded: ReadonlySet<string>; hidden: ReadonlySet<string> };

/**
 * A panel's collapsed header height, last measured while the panel was
 * visible, kept per rail side. A panel hidden in More or drawn expanded has
 * no collapsed header box on screen, so the room ladders and the prompt foot
 * read this rather than zero or the one-row token. Each rail forgets only
 * its own panel ids, since both rails measure independently.
 */
const collapsedHeaderHeights: Record<RailSide, Map<string, number>> = {
  left: new Map(),
  right: new Map(),
};

/** Records the collapsed height of a panel's header, measured while it is visible. */
export function rememberCollapsedHeaderHeight(side: RailSide, id: string, height: number): void {
  if (Number.isFinite(height) && height > 0) collapsedHeaderHeights[side].set(id, height);
}

/** The last remembered collapsed header height for a panel on `side`, else `fallback`. */
export function collapsedHeaderHeight(side: RailSide, id: string, fallback: number): number {
  return collapsedHeaderHeights[side].get(id) ?? fallback;
}

/** Forgets headers of panels no longer on `side`. */
export function forgetCollapsedHeaderHeights(side: RailSide, ids: ReadonlySet<string>): void {
  for (const id of collapsedHeaderHeights[side].keys())
    if (!ids.has(id)) collapsedHeaderHeights[side].delete(id);
}

/**
 * The panels folded only for the input, by the lift or the header-only
 * fallback: those of `now` that the ladder would draw
 * in `unlifted`, the same rail's room down to the window's bottom.
 */
export function heldByLift(now: RailRoom, unlifted: RailRoom): ReadonlySet<string> {
  return new Set([...now.folded].filter((id) => !unlifted.folded.has(id)));
}

/**
 * A rail with no room for its headers above the input (app/promptFoot.ts),
 * drawn in its whole room `height` with every panel folded to its header.
 */
export function headersOnlyRoom(
  panels: readonly RailRoomPanel[],
  height: number,
  gap: number,
  moreHeight: number,
  picked?: string,
): RailRoom {
  const headers = panels.map((panel) => ({ ...panel, collapsed: true }));
  const { hidden } = railRoom(headers, height, gap, moreHeight, picked);
  const folded = new Set(panels.filter((panel) => !panel.collapsed).map((panel) => panel.id));
  return { folded, hidden };
}

/** INF-609: fold the middle, then reserve one More header for those that cannot fit. */
export function railRoom(
  panels: readonly RailRoomPanel[],
  height: number,
  gap: number,
  moreHeight: number,
  picked?: string,
): RailRoom {
  const folded = new Set<string>();
  const hidden = new Set<string>();
  const top = panels.filter((panel) => panel.end === "top");
  const bottom = panels.filter((panel) => panel.end === "bottom");
  const distances = new Map([
    ...top.map((panel, index) => [panel.id, index] as const),
    ...bottom.map((panel, index) => [panel.id, bottom.length - 1 - index] as const),
  ]);
  // Stable ties keep the top group first. No panel-count limit or quadratic
  // re-summing: each fold/hide spends exactly the physical room it releases.
  const candidates = [...panels].sort(
    (a, b) =>
      Number(a.newest ?? false) - Number(b.newest ?? false) ||
      Number(a.pinned) - Number(b.pinned) ||
      (distances.get(b.id) ?? 0) - (distances.get(a.id) ?? 0),
  );
  let required =
    panels.reduce((sum, panel) => sum + panel.header + (panel.collapsed ? 0 : panel.body), 0) +
    Math.max(0, panels.length - 1) * gap;
  for (const panel of candidates) {
    if (required <= height) break;
    if (!panel.collapsed) {
      folded.add(panel.id);
      required -= panel.body;
    }
  }
  // Choosing More promises this header back, even when earlier expands are pinned.
  const hideOrder = picked
    ? [...candidates].sort((a, b) => Number(a.id === picked) - Number(b.id === picked))
    : candidates;
  for (const panel of hideOrder) {
    if (required <= height) break;
    required += hidden.size ? -panel.header - gap : moreHeight - panel.header;
    hidden.add(panel.id);
  }
  return { folded, hidden };
}
