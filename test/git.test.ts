import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { IGNORE, MAX_DIFF_CHARS, UserError } from "../src/config.js";
import {
  buildDiffArgs,
  commitStaged,
  detectBase,
  emptyDiffMessage,
  getDiff,
  pickBase,
  truncateDiff,
  type BaseProbes,
} from "../src/git.js";

/* ---------------------------- unit tests ---------------------------- */

describe("truncateDiff", () => {
  test("leaves small diffs alone", () => {
    const r = truncateDiff("abc", 10);
    assert.deepEqual(r, { diff: "abc", truncated: false, droppedChars: 0 });
  });

  test("leaves a diff exactly at the limit alone", () => {
    assert.equal(truncateDiff("x".repeat(10), 10).truncated, false);
  });

  test("cuts at the limit, appends a marker, reports what was dropped", () => {
    const r = truncateDiff("x".repeat(25), 10);
    assert.equal(r.truncated, true);
    assert.equal(r.droppedChars, 15);
    assert.ok(r.diff.startsWith("x".repeat(10)));
    assert.ok(r.diff.endsWith("[diff truncated]"));
  });

  test("defaults to MAX_DIFF_CHARS", () => {
    assert.equal(truncateDiff("x".repeat(MAX_DIFF_CHARS + 1)).truncated, true);
  });
});

describe("buildDiffArgs", () => {
  test("staged mode", () => {
    assert.deepEqual(buildDiffArgs("staged", undefined, []), ["diff", "--staged", "--", "."]);
  });

  test("branch mode uses base...HEAD", () => {
    assert.deepEqual(buildDiffArgs("branch", "origin/main", []), [
      "diff",
      "origin/main...HEAD",
      "--",
      ".",
    ]);
  });

  test("always appends the ignore list", () => {
    const args = buildDiffArgs("staged", undefined);
    for (const p of IGNORE) assert.ok(args.includes(p));
  });

  test("branch mode without a base is a programming error", () => {
    assert.throws(() => buildDiffArgs("branch", undefined));
  });
});

describe("emptyDiffMessage", () => {
  test("staged", () => assert.match(emptyDiffMessage("staged"), /git add/));
  test("branch names the base", () => assert.match(emptyDiffMessage("branch", "main"), /No diff vs main/));
});

describe("pickBase", () => {
  const probes = (head: string | null, existing: string[]): BaseProbes => ({
    originHead: () => head,
    refExists: (r) => existing.includes(r),
  });

  test("explicit --base wins and nothing is probed", () => {
    const p: BaseProbes = {
      originHead: () => assert.fail("should not probe"),
      refExists: () => assert.fail("should not probe"),
    };
    assert.equal(pickBase("develop", p), "develop");
  });

  test("empty --base is treated as not given", () => {
    assert.equal(pickBase("", probes("origin/main", [])), "origin/main");
  });

  test("origin/HEAD beats local names", () => {
    assert.equal(pickBase(undefined, probes("origin/trunk", ["main"])), "origin/trunk");
  });

  test("falls back in order: main before master", () => {
    assert.equal(pickBase(undefined, probes(null, ["master", "main"])), "main");
  });

  test("falls back to master when main is missing", () => {
    assert.equal(pickBase(undefined, probes(null, ["master"])), "master");
  });

  test("falls back to remote-only branches last", () => {
    assert.equal(pickBase(undefined, probes(null, ["origin/master"])), "origin/master");
  });

  test("returns null when nothing matches", () => {
    assert.equal(pickBase(undefined, probes(null, [])), null);
  });
});

/* ------------------- integration tests (real git) ------------------- */

describe("against a real temp repo", () => {
  let dir: string;
  const g = (...args: string[]) =>
    execFileSync("git", args, { cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  const write = (rel: string, content: string) => {
    const full = path.join(dir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content);
  };

  before(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "gitreview-test-"));
    g("init", "-b", "main");
    g("config", "user.email", "test@example.com");
    g("config", "user.name", "Test");
    g("config", "commit.gpgsign", "false");
    write("README.md", "# hi\n");
    g("add", ".");
    g("commit", "-m", "chore: init");
  });

  after(() => fs.rmSync(dir, { recursive: true, force: true }));

  test("staged diff with nothing staged fails clearly", () => {
    assert.throws(() => getDiff("staged", undefined, { cwd: dir }), (e: unknown) => {
      return e instanceof UserError && /Nothing staged/.test(e.message);
    });
  });

  test("staged diff keeps source files and drops lockfiles, minified files and secrets (at any depth)", () => {
    write("src/app.ts", "export const a = 1;\n");
    write("package-lock.json", '{"lock":true}\n');
    write("packages/web/package-lock.json", '{"nested":true}\n');
    write("dist/app.min.js", "var a=1;\n");
    write(".env", "GROQ_API_KEY=gsk_secret_root\n");
    write("apps/api/.env", "GROQ_API_KEY=gsk_secret_nested\n");
    write("apps/api/.env.local", "TOKEN=nope\n");
    write("certs/server.pem", "-----BEGIN PRIVATE KEY-----\n");
    g("add", "-f", ".");

    const diff = getDiff("staged", undefined, { cwd: dir });

    assert.match(diff, /src\/app\.ts/);
    for (const leaked of [
      "package-lock.json",
      "app.min.js",
      "gsk_secret_root",
      "gsk_secret_nested",
      "TOKEN=nope",
      "BEGIN PRIVATE KEY",
    ]) {
      assert.ok(!diff.includes(leaked), `diff should not contain ${leaked}`);
    }
  });

  test("commitStaged commits what is staged", () => {
    commitStaged("feat: add app", { cwd: dir });
    assert.match(g("log", "-1", "--pretty=%s"), /feat: add app/);
  });

  test("detectBase finds local main when there is no remote", () => {
    assert.equal(detectBase(undefined, dir), "main");
  });

  test("branch diff shows commits that are only on the feature branch", () => {
    g("checkout", "-b", "feature");
    write("src/feature.ts", "export const f = 2;\n");
    g("add", ".");
    g("commit", "-m", "feat: feature");

    const diff = getDiff("branch", undefined, { cwd: dir });
    assert.match(diff, /src\/feature\.ts/);
    assert.ok(!diff.includes("src/app.ts"), "commits already on main should not appear");
  });

  test("branch diff on the base branch itself explains why it is empty", () => {
    g("checkout", "main");
    assert.throws(() => getDiff("branch", "main", { cwd: dir }), (e: unknown) => {
      return e instanceof UserError && /No diff vs main/.test(e.message);
    });
  });

  test("unknown base surfaces a git error instead of crashing", () => {
    assert.throws(() => getDiff("branch", "nope", { cwd: dir }), (e: unknown) => {
      return e instanceof UserError && /git error/.test(e.message);
    });
  });
});