import { existsSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { cardSchema } from "../../src/shared/cards";
import { firstmateQuietCard } from "../../src/core/orchestrator/hostCards";
import { waitForFirstmateIdle } from "./crew";
import { mateBubble } from "./lastTurn";
import { launchApp } from "./launch";
import { resizeWindow } from "./layout";
import { heroShot, themed, windowShot } from "./pictures";
import { promptInput } from "./prompt";
import { HANGS_ONCE_WORDS, hangsOnce } from "./scenarios/interruptFirstmate";

// Throwaway: the changed views, before and after, for a change's story.
const AFTER = existsSync("src/shared/firstmateTurn.ts");
import * as m from "../../src/shared/i18n/messages.generated";
const QUIET = (m as any).cardFirstmateQuiet?.({ count: 20 });
const SIDE = AFTER ? "after" : "before";

test("pictures", async ({}, info) => {
  test.setTimeout(600_000);
  const app = await launchApp({ scenarios: [hangsOnce], withMockProvider: true });
  const { page } = app;
  const shot = async (name: string) => {
    for (const theme of ["dark", "light"] as const) {
      await themed(app.app, page, theme);
      await page.waitForTimeout(700);
      await windowShot(page, info.outputPath(`${name}-${SIDE}-${theme}.png`));
    }
    await themed(app.app, page);
  };
  try {
    await expect(promptInput(page)).toBeEnabled({ timeout: 30_000 });
    await resizeWindow(app.app, page, { width: 1200, height: 800 });
    await shot("idle");
    await promptInput(page).fill(HANGS_ONCE_WORDS);
    await promptInput(page).press("Enter");
    await expect.poll(() => app.mockProvider?.heldThreadAnswers(), { timeout: 30_000 }).toBe(1);
    await page.waitForTimeout(1500);
    await shot("empty");
    if (AFTER) {
      const button = page.locator("[data-interrupt-firstmate]");
      await heroShot(app.app, page, {
        region: page.locator("[data-voice-input-shell]"),
        anchors: [page.locator("[data-last-turn]")],
        name: "interrupt-first-mate",
        dir: info.outputPath("hero"),
      });
      await button.hover();
      await page.waitForTimeout(1200);
      await shot("tooltip");
      await page.mouse.move(5, 300);
    }
    await promptInput(page).fill("Then check the release notes");
    await shot("draft");
    await promptInput(page).fill("Then check the release notes\nand the migration\nand the docs");
    await shot("long");
    await promptInput(page).fill("");
    await app.app.evaluate(
      ({ BrowserWindow }, card) => {
        for (const window of BrowserWindow.getAllWindows())
          window.webContents.send("inf:cards", [card]);
      },
      cardSchema.parse({
        ...(firstmateQuietCard as any)(
          AFTER ? `<p>${QUIET}</p>` : "Your first mate has said nothing for 20 minutes while working. It may be stuck; it recovers on its own when it finishes.",
          AFTER ? "turn-1" : undefined,
        ),
        createdAt: Date.now(),
      }),
    );
    await page.waitForTimeout(1500);
    await shot("card");
    await app.app.evaluate(({ BrowserWindow }) => {
      for (const window of BrowserWindow.getAllWindows()) window.webContents.send("inf:cards", []);
    });
    if (AFTER) {
      // The app ends a silent model request itself after 3 minutes, so the window is told of the quiet turn directly.
      const { turn } = (await page.evaluate(() => window.infinitary.conversation.state())) as any;
      await app.app.evaluate(({ BrowserWindow }, told) => {
        for (const window of BrowserWindow.getAllWindows())
          window.webContents.send("inf:firstmate:turn", { turn: told });
      }, { ...turn, quietMinutes: 3 });
      await expect(page.locator("[data-firstmate-quiet]")).toBeVisible();
    }
    await page.waitForTimeout(1000);
    await shot("quiet");
    if (AFTER) {
      await page.locator("[data-interrupt-firstmate]").click();
      await waitForFirstmateIdle(page);
      await expect(mateBubble(page)).toHaveText("Interrupted");
      await page.waitForTimeout(800);
      await shot("interrupted");
    }
    // A failed journey keeps its files on the run, which is where these pictures are read.
    throw new Error("Pictures taken; failing keeps them on the run");
  } finally {
    await app.close();
  }
});
