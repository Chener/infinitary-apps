import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { box, openOverlay, TITLES } from "./overlayMessage";
import { stageAtRest } from "./stack";
const SIDE: string = "before";
test("pictures", async () => {
  const bridge: any = await openOverlay(TITLES, null);
  await expect.poll(() => box()?.disabled).toBe(false);
  await stageAtRest();
  if (SIDE === "after") bridge.push("inf:firstmate:turn", { turn: { id: "t", offered: true } });
  const { useShellStore } = await import("../../src/renderer/src/app/store");
  for (const theme of ["dark", "light"] as const) {
    useShellStore.getState().setTheme(theme);
    await new Promise((r) => setTimeout(r, 900));
    const shot = (await page.screenshot({ base64: true, save: false })) as unknown;
    const data = typeof shot === "string" ? shot : (shot as { base64: string }).base64;
    for (let i = 0; i * 2000 < data.length; i++)
      console.log(`SHOT:${SIDE}-${theme}:${i}:${data.slice(i * 2000, (i + 1) * 2000)}:END`);
  }
  throw new Error("Pictures taken");
}, 120_000);
