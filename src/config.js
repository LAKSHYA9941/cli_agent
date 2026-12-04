import { parseArgs } from "node:util";
import "dotenv/config";

export const MODEL = process.env.GROQ_MODEL ?? "llama-3.3-70b-versatile";
export const MAX_DIFF_CHARS = 24_000;
export const IGNORE = [
  ":!package-lock.json",
  ":!pnpm-lock.yaml",
  ":!yarn.lock",
  ":!*.min.js",
];

export interface CliOptions {
  cmd: string | undefined;
  subcmd: string | undefined;
  base: string;
  apply: boolean;
}

export function die(msg: string): never {
  console.error(msg);
  process.exit(1);
}

export function getCliOptions(): CliOptions {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      base: { type: "string", default: "main" },
      apply: { type: "boolean", default: false },
    },
  });

  return {
    cmd: positionals[0],
    subcmd: positionals[1],
    base: values.base,
    apply: values.apply,
  };
}