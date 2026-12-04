import Groq from "groq-sdk";
import { die, MODEL } from "./config.js";


const COMMIT_PROMPT =
  "Write a Conventional Commits message for this diff. Subject line max 72 chars, imperative mood. " +
  "Add a short body only if the change isn't obvious. Output ONLY the message, no code fences.";

const REVIEW_PROMPT =
  "You are a senior engineer doing code review. For the diff, list: (1) bugs/risks, (2) security issues, " +
  "(3) readability/maintainability suggestions, (4) missing tests. Reference file names. " +
  "Be specific and brief. If something is fine, don't invent problems.";

function createClient(): Groq {
  if (!process.env.GROQ_API_KEY) die("Set GROQ_API_KEY first.");
  return new Groq({ apiKey: process.env.GROQ_API_KEY });
}

export async function generateCompletion(
  system: string,
  user: string,
  stream: boolean,
): Promise<string> {
  const groq = createClient();
  const res = await groq.chat.completions.create({
    model: MODEL,
    temperature: 0.2,
    stream: true,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  });

  let out = "";
  for await (const chunk of res) {
    const t = chunk.choices[0]?.delta?.content ?? "";
    out += t;
    if (stream) process.stdout.write(t);
  }
  return out.trim();
}

export async function generateCommitMessage(diff: string): Promise<string> {
  return generateCompletion(COMMIT_PROMPT, diff, false);
}

export async function streamCodeReview(diff: string): Promise<void> {
  await generateCompletion(REVIEW_PROMPT, diff, true);
  console.log();
}