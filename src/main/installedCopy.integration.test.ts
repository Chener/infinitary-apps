import { execFileSync, spawn } from "node:child_process";
import { cpSync, mkdirSync, realpathSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { scratchDir } from "../../tests/helpers/scratchDirs";
import { REMOVED_PROGRAM, runningFile } from "./installedCopy";

vi.mock("electron", () => ({ app: { isPackaged: false } }));

// INF-20987: the installer's own steps on an app that already runs. Needs a Mac: the answer is macOS's.
describe.runIf(process.platform === "darwin")("which file a running Mac program runs", () => {
  it("follows it through an install, which moves the old app away, puts a new one there and deletes the old", async () => {
    const dir = realpathSync(scratchDir("infinitary-installed-copy-"));
    const app = join(dir, "App");
    const away = join(dir, "Away");
    mkdirSync(app);
    const program = join(app, "program");
    // A copy of a system program is killed for its platform signature until it is signed again, ad hoc.
    cpSync("/bin/cat", program);
    execFileSync("/usr/bin/codesign", ["--force", "--sign", "-", program], { stdio: "ignore" });
    const child = spawn(program, [], { stdio: ["pipe", "pipe", "ignore"] });
    try {
      const pid = child.pid;
      if (pid === undefined) throw new Error("the program did not start");
      child.stdin.write("up\n");
      await new Promise((up) => child.stdout.once("data", up));
      expect(runningFile(pid)).toBe(program);
      renameSync(app, away);
      cpSync(away, app, { recursive: true });
      expect(runningFile(pid)).toBe(join(away, "program"));
      rmSync(away, { recursive: true });
      expect(runningFile(pid)).toBe(REMOVED_PROGRAM);
    } finally {
      child.kill("SIGKILL");
    }
  });
});
