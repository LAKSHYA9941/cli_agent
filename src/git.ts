import { execFileSync } from "node:child_process";
import { die, IGNORE, MAX_DIFF_CHARS } from "./config.js";

export type DiffMode = "staged" | "branch";

export interface GitOptions {
  /** Run git in this directory instead of process.cwd(). Used by tests. */
  cwd?: string;
}

/* ------------------------------------------------------------------ */
/* Pure helpers (no git, no process access) – easy to unit test        */
/* ------------------------------------------------------------------ */

export const BASE_FALLBACKS = ["main", "master", "origin/main", "origin/master"] as const;

export function buildDiffArgs(
  mode: DiffMode,
  base: string | undefined,
  ignore: readonly string[] = IGNORE,
): string[] {
  if (mode === "staged") return ["diff", "--staged", "--", ".", ...ignore];
  if (!base) throw new Error("buildDiffArgs: branch mode needs a base");
  return ["diff", `${base}...HEAD`, "--", ".", ...ignore];
}

export interface TruncateResult {
  diff: string;
  truncated: boolean;
  droppedChars: number;
}

export function truncateDiff(diff: string, max: number = MAX_DIFF_CHARS): TruncateResult {
  if (diff.length <= max) return { diff, truncated: false, droppedChars: 0 };
  return {
    diff: diff.slice(0, max) + "\n\n[diff truncated]",
    truncated: true,
    droppedChars: diff.length - max,
  };
}

export function emptyDiffMessage(mode: DiffMode, base?: string): string {
  return mode === "staged"
    ? "Nothing staged. Run git add first."
    : `No diff vs ${base}. Common causes: you are on the base branch itself, so ${base}...HEAD has no unique commits, or the repository has no commits/HEAD yet.`;
}

/** The two questions base detection needs answered, injected so tests can fake them. */
export interface BaseProbes {
  originHead(): string | null;
  refExists(ref: string): boolean;
}

/** --base wins, then origin/HEAD, then common names in order. Returns null if nothing fits. */
export function pickBase(explicit: string | undefined, probes: BaseProbes): string | null {
  if (explicit) return explicit;
  const head = probes.originHead();
  if (head) return head;
  return BASE_FALLBACKS.find((b) => probes.refExists(b)) ?? null;
}

/* ------------------------------------------------------------------ */
/* Thin wrappers around the git binary                                 */
/* ------------------------------------------------------------------ */

function run(args: string[], opts: GitOptions = {}): string {
  try {
    return execFileSync("git", args, {
      encoding: "utf8",
      maxBuffer: 20 * 1024 * 1024,
      cwd: opts.cwd,
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (e: any) {
    die("git error: " + (e.stderr?.toString() || e.message));
  }
}

/** Kept for backwards compatibility with callers that use git(...args). */
export function git(...args: string[]): string {
  return run(args);
}

function realProbes(cwd?: string): BaseProbes {
  return {
    originHead() {
      try {
        const ref = execFileSync("git", ["symbolic-ref", "--short", "refs/remotes/origin/HEAD"], {
          encoding: "utf8",
          stdio: ["ignore", "pipe", "ignore"],
          cwd,
        }).trim();
        return ref || null;
      } catch {
        return null; // origin/HEAD not set; fall back to common names
      }
    },
    refExists(ref) {
      try {
        execFileSync("git", ["rev-parse", "--verify", "--quiet", ref], { stdio: "ignore", cwd });
        return true;
      } catch {
        return false;
      }
    },
  };
}

export function detectBase(explicit?: string, cwd?: string): string {
  const base = pickBase(explicit, realProbes(cwd));
  if (!base) die("Couldn't find a base branch. Pass one with --base <name>.");
  return base;
}

export function getDiff(mode: DiffMode, base?: string, opts: GitOptions = {}): string {
  const resolvedBase = mode === "branch" ? detectBase(base, opts.cwd) : undefined;
  const diff = run(buildDiffArgs(mode, resolvedBase), opts);
  if (!diff.trim()) die(emptyDiffMessage(mode, resolvedBase));

  const t = truncateDiff(diff);
  if (t.truncated) {
    console.error(`(diff was large, truncated: ${t.droppedChars} characters not sent)\n`);
  }
  return t.diff;
}

export function commitStaged(message: string, opts: GitOptions = {}): string {
  return run(["commit", "-m", message], opts);
}