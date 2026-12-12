# @ls_1128/git-review

CLI tool that generates Conventional Commit messages and streams code reviews from git diffs using Groq.

[![npm version](https://img.shields.io/npm/v/@ls_1128/git-review)](https://www.npmjs.com/package/@ls_1128/git-review)
[![CI](https://github.com/LAKSHYA9941/git-review/actions/workflows/ci.yml/badge.svg)](https://github.com/LAKSHYA9941/git-review/actions/workflows/ci.yml)
[![License: ISC](https://img.shields.io/badge/license-ISC-blue.svg)](LICENSE)

## Quick start

Run without installing:

```sh
npx @ls_1128/git-review commit
```

Or install globally (requires Node.js >= 18):

```sh
npm i -g @ls_1128/git-review
gitreview commit
gitreview review
```

## API key setup

Get an API key at [console.groq.com](https://console.groq.com), then set `GROQ_API_KEY`:

PowerShell:

```powershell
$env:GROQ_API_KEY="gsk_..."
```

Bash:

```sh
export GROQ_API_KEY=gsk_...
```

Or place a `.env` file in the directory where you run the command:

```dotenv
GROQ_API_KEY=gsk_...
```

Optional: set `GROQ_MODEL` to override the default model (`llama-3.3-70b-versatile`).

## Commands

| Command | Description |
| --- | --- |
| `gitreview commit` | Generate a Conventional Commit message from staged changes. |
| `gitreview commit --apply` | Generate a commit message, prompt `[y/N]`, and run `git commit` if `y`. |
| `gitreview review` | Stream a code review for staged changes. |
| `gitreview review branch` | Stream a code review for committed changes on the current branch vs base. |
| `gitreview review branch --base <name>` | Stream a code review comparing `<name>...HEAD`. |

## How it works

1. Runs `git diff` for staged changes or `<base>...HEAD`.
2. Filters out excluded files at any directory depth.
3. Truncates diffs above 24,000 characters and wraps the diff in `<diff>...</diff>`.
4. Sends the diff to Groq and outputs either a commit message or a streamed review.

## Privacy and safety

- Your diff is sent to the Groq API. Do not run it on code you cannot share with Groq.
- Excluded from diffs at any depth: `package-lock.json`, `pnpm-lock.yaml`, `yarn.lock`, `*.min.js`, `.env`, `.env.*`, `*.pem`, `*.key`, `id_rsa*`.
- Never modifies working tree files.
- Only `gitreview commit --apply` runs `git commit`, and only after you type `y`.

## Limitations

- `commit` and default `review` inspect staged changes only (`git add` first).
- `review branch` inspects committed changes only (`<base>...HEAD`), not uncommitted edits.
- Diffs longer than 24,000 characters are truncated before being sent.
- Base branch auto-detection checks in order: `origin/HEAD`, `main`, `master`, `origin/main`, `origin/master`.

## Development

Requires Node 22 for the `test/**/*.test.ts` test glob:

```sh
git clone https://github.com/LAKSHYA9941/git-review.git
cd git-review
npm ci
npm test
npm run build
```

## License

[ISC](LICENSE)
