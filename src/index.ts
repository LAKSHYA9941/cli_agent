#!/usr/bin/env node

import "dotenv/config";
import { getCliOptions } from "./config.js";
import { printUsage, runCommit, runReview } from "./cli.js";
const apiKey = process.env.GROQ_API_KEY;

if (!apiKey) {
    console.error(
        "Missing GROQ_API_KEY. Set it with: export GROQ_API_KEY=gsk_..."
    );
    process.exit(1);
}

const { cmd, subcmd, base, apply } = getCliOptions();

if (cmd === "commit") await runCommit(apply);
else if (cmd === "review") await runReview(subcmd, base);
else printUsage();