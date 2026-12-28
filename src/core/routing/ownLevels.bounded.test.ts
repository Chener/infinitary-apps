import { offeringKey } from "@shared/modelSlots";
import type { WorkShape } from "@shared/routingPolicy";
import { describe, expect, it } from "vitest";
import type { QuotaService } from "../quota/quotaService";
import { openInMemoryDatabase } from "../storage/db";
import { DecisionStore } from "../storage/decisionStore";
import { SettingsStore } from "../storage/settingsStore";
import { type AccountModels, ModelSlots } from "./modelSlots";
import { Router } from "./router";

/**
 * The captain's choice for the levels (docs/routing.md, "The fallback"), as
 * one rule: once a person has changed a level themselves, a model in no level
 * is never picked on its own, and work waits while none of theirs is
 * available; a model the work names still runs, and while it is gone its
 * stand-in is only ever one of theirs; and a person who never changed a level
 * always gets an available model.
 *
 * A bounded check on the real `ModelSlots` and `Router`: four offerings, each
 * in no level, in Normal or in High, each account available or gone, work
 * asking for either level, and naming no model or any of the four.
 */

/** Three with a starting level and one, as an API key serves, with none. */
const OFFERINGS = [
  { provider: "openai-codex", id: "gpt-6.1-sol" },
  { provider: "xai", id: "grok-4.7" },
  { provider: "anthropic-claude", id: "claude-sonnet-5-5" },
  { provider: "openrouter", id: "~anthropic/claude-sonnet-latest" },
] as const;
const LEVELS = ["low", "medium", "high", "premium"] as const;
const PLACED_AT = [undefined, "medium", "high"] as const;
const ASKS = ["medium", "high"] as const;

const accounts: AccountModels[] = OFFERINGS.map((model) => ({
  accountId: `acct-${model.provider}`,
  accountLabel: "personal",
  providerId: model.provider,
  models: [model],
}));

/** Every list of one pick per offering. */
function* picks<T>(options: readonly T[], length = OFFERINGS.length): Generator<T[]> {
  if (length === 0) yield [];
  else for (const rest of picks(options, length - 1)) for (const o of options) yield [...rest, o];
}

function home() {
  const db = openInMemoryDatabase();
  const settings = new SettingsStore(db);
  const slots = new ModelSlots({
    settings,
    accounts: () => accounts,
    quotaModels: () => undefined,
  });
  slots.reconcile();
  let on: boolean[] = [];
  const router = new Router({
    decisions: new DecisionStore(db),
    settings,
    quota: { latestModels: () => undefined, latest: () => undefined } as unknown as QuotaService,
    availableModels: () => OFFERINGS.filter((_, index) => on[index]),
    slots,
  });
  /** Every availability, ask and name over the levels as they stand. */
  const each = (
    check: (row: {
      on: boolean[];
      named: number | undefined;
      choice: string | undefined;
      waits: boolean;
      label: string;
    }) => void,
  ) => {
    for (const available of picks([true, false]))
      for (const intelligence of ASKS)
        for (const named of [undefined, 0, 1, 2, 3]) {
          on = available;
          const shape: WorkShape = {
            kind: "implement",
            kind_source: "ask",
            intelligence,
            ...(named === undefined ? {} : { override_model_id: offeringKey(OFFERINGS[named]) }),
          };
          const result = router.preview("Tidy the header", shape, {
            placed: { work: [], samples: [], charges: {} },
          }).result;
          check({
            on: available,
            named,
            choice: result.choice && offeringKey(result.choice),
            waits: result.levelsWait === true,
            label: JSON.stringify({ available, intelligence, named }),
          });
        }
  };
  return { slots, each };
}

const key = (index: number) => offeringKey(OFFERINGS[index] as (typeof OFFERINGS)[number]);

describe("a person's own levels, across every bounded case", () => {
  it("never picks a model in no level, waits while none of theirs is available, and runs a named one", () => {
    const { slots, each } = home();
    let waited = 0;
    let ran = 0;
    for (const placed of picks(PLACED_AT)) {
      for (const [index, level] of placed.entries()) {
        // Moved as the board moves it, so a level that ends where it began was still changed.
        for (const at of LEVELS) slots.setSlotMembership(key(index), at, true);
        for (const at of LEVELS) if (at !== level) slots.setSlotMembership(key(index), at, false);
      }
      each(({ on, named, choice, waits, label }) => {
        const at = `${JSON.stringify(placed)} ${label}`;
        const theirs = [0, 1, 2, 3].filter((index) => placed[index] && on[index]).map(key);
        if (named !== undefined) {
          expect(on[named] ? [key(named)] : [...theirs, undefined], at).toContain(choice);
          expect(waits, at).toBe(false);
          return;
        }
        expect(waits, at).toBe(theirs.length === 0);
        if (theirs.length > 0) expect(theirs, at).toContain(choice);
        else expect(choice, at).toBeUndefined();
        if (waits) waited++;
        else ran++;
      });
    }
    // 81 placements x 16 availabilities x 2 asks, with no model named.
    expect(waited + ran).toBe(2592);
    // Each offering is unplaced or gone in 4 of its 6 combinations: 4^4 x 2 asks.
    expect(waited).toBe(512);
  });

  it("always finds a person who never changed a level an available model", () => {
    const { each } = home();
    each(({ on, named, choice, waits, label }) => {
      expect(waits, label).toBe(false);
      const available = [0, 1, 2, 3].filter((index) => on[index]).map(key);
      if (named !== undefined && on[named]) expect(choice, label).toBe(key(named));
      else if (available.length > 0) expect(available, label).toContain(choice);
      else expect(choice, label).toBeUndefined();
    });
  });
});
