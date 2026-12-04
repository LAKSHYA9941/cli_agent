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

function detectBase(explicitBase?: string): string {
  if (explicitBase !== undefined) return explicitBase;

  try {
    const ref = execFileSync("git", ["symbolic-ref", "--short", "refs/remotes/origin/HEAD"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    if (ref) return ref;
  } catch {
    // Fall back to common branch names when origin/HEAD is unavailable.
  }

  for (const branch of ["main", "master", "origin/main", "origin/master"]) {
    try {
      execFileSync("git", ["rev-parse", "--verify", "--quiet", branch], {
        stdio: "ignore",
      });
      return branch;
    } catch {
      // Try the next candidate.
    }
  }

  die("Couldn't find a base branch. Pass one with --base <name>.");
}

export function getDiff(mode: DiffMode, base?: string): string {
  const resolvedBase = mode === "branch" ? detectBase(base) : undefined;
  const args =
    mode === "staged"
      ? ["diff", "--staged", "--", ".", ...IGNORE]
      : ["diff", `${resolvedBase}...HEAD`, "--", ".", ...IGNORE];

  let diff = git(...args);
  if (!diff.trim()) {
    die(
      mode === "staged"
        ? "Nothing staged. Run git add first."
        : `No diff vs ${resolvedBase}. Common causes: you are on the base branch itself, so ${resolvedBase}...HEAD has no unique commits, or the repository has no commits/HEAD yet.`,
    );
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