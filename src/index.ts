#!/usr/bin/env node

import dotenv from "dotenv";
import { die, getCliOptions, MISSING_API_KEY_MSG, UserError } from "./config.js";
import { printUsage, runCommit, runReview } from "./cli.js";

dotenv.config({ quiet: true });

try {
  if (!process.env.GROQ_API_KEY) {
    die(MISSING_API_KEY_MSG);
  }

  const { cmd, subcmd, base, apply } = getCliOptions();

  if (cmd === "commit") await runCommit(apply);
  else if (cmd === "review") await runReview(subcmd, base);
  else printUsage();
} catch (err) {
  if (err instanceof UserError) {
    console.error(err.message);
    process.exit(1);
  }
  throw err;
}
