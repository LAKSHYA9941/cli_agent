import { execFileSync } from "node:child_process";
import { die, IGNORE, MAX_DIFF_CHARS } from "./config.js";

export type DiffMode = "staged" | "branch";

export function git(...args: string[]): string {
  try {
    return execFileSync("git", args, {
      encoding: "utf8",
      maxBuffer: 20 * 1024 * 1024,
    });
  } catch (e: any) {
    die("git error: " + (e.stderr?.toString() || e.message));
  }
}

export function getDiff(mode: DiffMode, base: string): string {
  const args =
    mode === "staged"
      ? ["diff", "--staged", "--", ".", ...IGNORE]
      : ["diff", `${base}...HEAD`, "--", ".", ...IGNORE];

  let diff = git(...args);
  if (!diff.trim()) {
    die(mode === "staged" ? "Nothing staged. Run git add first." : `No diff vs ${base}`);
  }

  if (diff.length > MAX_DIFF_CHARS) {
    diff = diff.slice(0, MAX_DIFF_CHARS) + "\n\n[diff truncated]";
    console.error("(diff was large, truncated)\n");
  }

  return diff;
}

export function commitStaged(message: string): string {
  return git("commit", "-m", message);
}