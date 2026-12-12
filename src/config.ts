import { parseArgs } from "node:util";

export const DEFAULT_MODEL = "llama-3.3-70b-versatile";
export const MODEL = process.env.GROQ_MODEL ?? DEFAULT_MODEL;
export const MAX_DIFF_CHARS = 24_000;
export const MISSING_API_KEY_MSG =
  "Missing GROQ_API_KEY. Set it in your shell or in a .env file in the current directory. Get a key at https://console.groq.com";

export function getModel(): string {
  return process.env.GROQ_MODEL || DEFAULT_MODEL;
}
const EXCLUDED = ["package-lock.json", "pnpm-lock.yaml", "yarn.lock", "*.min.js",
  ".env", ".env.*", "*.pem", "*.key", "id_rsa*"];
export const IGNORE = EXCLUDED.map((p) => `:(exclude,glob)**/${p}`);

export interface CliOptions {
  cmd: string | undefined;
  subcmd: string | undefined;
  base: string | undefined;
  apply: boolean;
}

export class UserError extends Error { }

export function die(msg: string): never {
  throw new UserError(msg);
}
export function getCliOptions(): CliOptions {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      base: { type: "string" },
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