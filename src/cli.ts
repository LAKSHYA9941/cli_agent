import readline from "node:readline/promises";
import { commitStaged, getDiff } from "./git.js";
import { generateCommitMessage, streamCodeReview } from "./llm.js";

export async function runCommit(apply: boolean): Promise<void> {
  const diff = getDiff("staged");
  const msg = await generateCommitMessage(diff);

  console.log("\n" + msg + "\n");
  if (!apply) {
    console.log("(use --apply to commit with this message)");
    return;
  }

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  let answer = "";
  try {
    answer = await rl.question("Commit with this message? [y/N] ");
  } finally {
    rl.close();
  }

  if (answer.trim().toLowerCase() === "y") {
    console.log(commitStaged(msg));
  }
}

export async function runReview(subcmd: string | undefined, base: string | undefined): Promise<void> {
  const mode = subcmd === "branch" ? "branch" : "staged";
  const diff = getDiff(mode, base);
  await streamCodeReview(diff);
}

export function printUsage(): void {
  console.log("usage:\n  gitreview commit [--apply]\n  gitreview review [branch] [--base <branch>]");
}