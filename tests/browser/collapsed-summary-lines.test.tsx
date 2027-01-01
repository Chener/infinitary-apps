import "../../src/renderer/src/design/styles.css";
import type { CSSProperties } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { afterEach, expect, test } from "vitest";
import { shortParts, summaryOwnLines } from "../../src/renderer/src/plugins/panelRail";
import { SaidParts } from "../../src/renderer/src/plugins/SaidParts";
import { SidePanelChrome } from "../../src/renderer/src/plugins/SidePanelChrome";
import { panelSummaryOf } from "../../src/shared/plugins/panelSummary";

/**
 * A personal panel's collapsed summary can ask for lines of its own
 * (`rail.summarize` `ownLine`), so a timezone panel shows Beijing over the
 * US and keeps dates, weekdays, times and the day difference whole. At the
 * narrowest rail (300 px) each line stays on one line and its two-digit
 * date is not cut; a longer line wraps instead of being hidden or clipped.
 */

const BEIJING = "北京 12/31周五17:26";
const US = "美国 12/31周五01:26 差16h";
const LONG = "这是一行很长的摘要用来检查在窄栏里完整换行显示而不被截断";

function mount(raw: unknown): {
  host: HTMLElement;
  panel: HTMLElement;
  close: () => void;
} {
  const summary = panelSummaryOf(raw);
  if (!summary) throw new Error("expected a summary");
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  flushSync(() =>
    root.render(
      <div data-rail="left" style={{ "--rail-width": "300px", height: "400px" } as CSSProperties}>
        <SidePanelChrome
          id="timezone"
          title="时区对照"
          attribution={null}
          size="content"
          placementY="top"
          collapsed
          onToggleCollapsed={() => {}}
          compact={<SaidParts parts={shortParts(summary, Date.now())} fit />}
          compactStacked={summaryOwnLines(summary)}
        />
      </div>,
    ),
  );
  const panel = host.querySelector<HTMLElement>('[data-side-panel="timezone"]') as HTMLElement;
  return {
    host,
    panel,
    close: () => {
      root.unmount();
      host.remove();
    },
  };
}

afterEach(() => {
  for (const rail of document.querySelectorAll("[data-rail]")) rail.remove();
});

test("a two-line summary shows Beijing over the US whole at the narrowest rail", async () => {
  const { host, panel, close } = mount([
    { text: BEIJING, ownLine: true },
    { text: US, ownLine: true },
  ]);
  try {
    await document.fonts.ready;
    const parts = [...host.querySelectorAll<HTMLElement>("[data-panel-summary-part]")];
    const rows = [...host.querySelectorAll<HTMLElement>("[data-panel-summary-row]")];
    const summary = host.querySelector<HTMLElement>("[data-panel-summary]") as HTMLElement;
    expect(rows).toHaveLength(2);
    expect(parts.map((part) => part.textContent)).toEqual([BEIJING, US]);
    expect(summary.hasAttribute("data-panel-summary-stacked")).toBe(true);
    expect(summary.hasAttribute("data-panel-summary-left-out")).toBe(false);

    const summaryBox = summary.getBoundingClientRect();
    const panelBox = panel.getBoundingClientRect();
    const boxes = parts.map((part) => {
      const range = rangeOf(part);
      return {
        text: part.textContent,
        fragments: part.getClientRects().length,
        range,
        box: part.getBoundingClientRect(),
      };
    });
    for (const { text, fragments, range } of boxes) {
      expect(fragments, `${text} stays on one line`).toBe(1);
      expect(range.left, `${text} starts inside the summary`).toBeGreaterThanOrEqual(
        summaryBox.left - 0.5,
      );
      expect(range.right, `${text} ends inside the summary`).toBeLessThanOrEqual(
        summaryBox.right + 0.5,
      );
      expect(range.right, `${text} stays inside the panel`).toBeLessThanOrEqual(
        panelBox.right + 0.5,
      );
    }
    expect(boxes[1]?.box.top, "the US line sits below the Beijing line").toBeGreaterThan(
      boxes[0]?.box.top ?? 0,
    );
    expect(rows[1]?.getBoundingClientRect().top, "the rows do not overlap").toBeGreaterThanOrEqual(
      (rows[0]?.getBoundingClientRect().bottom ?? 0) - 0.5,
    );
    expect(panel.scrollWidth).toBeLessThanOrEqual(panel.clientWidth + 1);
    expect(panel.querySelector("header")?.getBoundingClientRect().height).toBeGreaterThanOrEqual(
      40,
    );
  } finally {
    close();
  }
});

test("a line longer than the rail wraps whole, without hiding or clipping", async () => {
  const { host, panel, close } = mount([{ text: LONG, ownLine: true }]);
  try {
    await document.fonts.ready;
    const part = host.querySelector<HTMLElement>("[data-panel-summary-part]") as HTMLElement;
    const summary = host.querySelector<HTMLElement>("[data-panel-summary]") as HTMLElement;
    expect(part.textContent).toBe(LONG);
    expect(part.getClientRects().length).toBeGreaterThan(1);
    expect(summary.hasAttribute("data-panel-summary-left-out")).toBe(false);
    expect(panel.scrollWidth).toBeLessThanOrEqual(panel.clientWidth + 1);
    const summaryBox = summary.getBoundingClientRect();
    const panelBox = panel.getBoundingClientRect();
    for (const rect of [...part.getClientRects()]) {
      expect(rect.left).toBeGreaterThanOrEqual(summaryBox.left - 0.5);
      expect(rect.right).toBeLessThanOrEqual(summaryBox.right + 0.5);
      expect(rect.top).toBeGreaterThanOrEqual(panelBox.top - 0.5);
      expect(rect.bottom).toBeLessThanOrEqual(panelBox.bottom + 0.5);
    }
  } finally {
    close();
  }
});

function rangeOf(part: Element): DOMRect {
  const range = document.createRange();
  range.selectNodeContents(part);
  return range.getBoundingClientRect();
}
