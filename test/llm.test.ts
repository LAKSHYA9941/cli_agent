import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { APIConnectionError, AuthenticationError, RateLimitError } from "groq-sdk";
import { die, UserError } from "../src/config.js";
import { toUserGroqError, wrapDiff } from "../src/llm.js";

describe("UserError and die", () => {
  test("die throws UserError", () => {
    assert.throws(() => die("boom"), (err: unknown) => {
      return err instanceof UserError && err.message === "boom";
    });
  });
});

describe("wrapDiff", () => {
  test("wraps diff in <diff>...</diff>", () => {
    assert.equal(wrapDiff("diff --git a/x b/x"), "<diff>\ndiff --git a/x b/x\n</diff>");
  });
});

describe("toUserGroqError", () => {
  const headers = new Headers();

  test("maps 401 AuthenticationError to a one-line UserError", () => {
    const err = new AuthenticationError(401, { message: "Invalid API Key" }, "Invalid API Key", headers);
    const out = toUserGroqError(err);
    assert.ok(out instanceof UserError);
    assert.match(out.message, /401/);
    assert.ok(!out.message.includes("\n"));
  });

  test("maps 429 RateLimitError to a one-line UserError", () => {
    const err = new RateLimitError(429, { message: "Too many requests" }, "Too many requests", headers);
    const out = toUserGroqError(err);
    assert.ok(out instanceof UserError);
    assert.match(out.message, /429/);
    assert.ok(!out.message.includes("\n"));
  });

  test("maps APIConnectionError to a network UserError", () => {
    const err = new APIConnectionError({ message: "Connection error." });
    const out = toUserGroqError(err);
    assert.ok(out instanceof UserError);
    assert.match(out.message, /Network error/i);
    assert.ok(!out.message.includes("\n"));
  });

  test("maps fetch failed Error to a network UserError", () => {
    const out = toUserGroqError(new TypeError("fetch failed"));
    assert.ok(out instanceof UserError);
    assert.match(out.message, /Network error/i);
  });

  test("returns null for unrelated errors", () => {
    assert.equal(toUserGroqError(new Error("unexpected bug")), null);
  });
});
