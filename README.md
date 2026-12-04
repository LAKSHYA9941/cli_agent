# gitreview

`gitreview` is a command-line helper for Git repositories. It sends a Git diff to
the Groq API to generate either a Conventional Commit message or a streamed code
review.

It has two workflows:

- **Commit message:** generate a message from staged changes and, optionally,
  commit with it after confirmation.
- **Code review:** review staged changes or compare the current branch with a
  base branch.

## Requirements

- Node.js 18 or later
- npm
- Git, with the project directory inside a Git repository
- A Groq API key

## Setup

Clone the repository, then install dependencies and build the CLI:

```sh
npm install
npm run build
```

The CLI loads `.env` from the current working directory. Create it in the
directory where you will run `gitreview`, or set these variables in your shell:

```dotenv
GROQ_API_KEY=your_groq_api_key
# Optional; defaults to llama-3.3-70b-versatile
GROQ_MODEL=llama-3.3-70b-versatile
```

Keep API keys private. The `.gitignore` in this repository excludes `.env`
files here; if you create one in another repository, verify that repository
also ignores it. Setting `GROQ_API_KEY` in your shell avoids storing the key
in a file.

## Usage

After building, run the CLI with Node:

```sh
node dist/index.js <command> [options]
```

Alternatively, make the `gitreview` command available on your machine:

```sh
npm link
```

Then run it from any Git repository:

```sh
gitreview <command> [options]
```

### Generate a commit message

Stage the changes you want included, then run:

```sh
gitreview commit
```

The generated message is printed but not committed. To allow the CLI to commit
with the generated message, use `--apply`:

```sh
gitreview commit --apply
```

With `--apply`, the CLI asks for confirmation before running `git commit`.
Answer `y` to commit; any other response leaves the changes uncommitted.

### Review changes

Review the staged diff:

```sh
gitreview review
```

Review the current branch against a base branch:

```sh
gitreview review branch
```

The base branch is detected from `origin/HEAD` when available, then from
`main`, `master`, `origin/main`, or `origin/master`. Specify a base explicitly
when needed:

```sh
gitreview review branch --base main
```

The review is streamed to the terminal. It asks the model to identify bugs and
risks, security issues, maintainability suggestions, and missing tests. It does
not modify files.

## Commands and options

| Command | Behavior |
| --- | --- |
| `commit` | Generate a Conventional Commit message from staged changes. |
| `commit --apply` | Generate a message, ask for confirmation, and commit if accepted. |
| `review` | Review the staged diff. |
| `review branch` | Review the current branch against a detected or specified base. |
| `review branch --base <branch>` | Choose the base branch for the branch review. |

## Diff handling

- Commit-message generation and the default review use **staged changes only**.
- Branch review compares `<base>...HEAD`; it reviews committed branch changes,
  not uncommitted working-tree changes.
- Lockfiles (`package-lock.json`, `pnpm-lock.yaml`, and `yarn.lock`) and
  minified `.min.js` files are excluded from diffs.
- Diffs larger than 24,000 characters are truncated before being sent to the
  model.
- Git errors, an empty diff, a missing API key, or an unavailable base branch
  are reported in the terminal.

## Configuration

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `GROQ_API_KEY` | Yes | — | API key used to authenticate with Groq. |
| `GROQ_MODEL` | No | `llama-3.3-70b-versatile` | Groq model used for generation and review. |

## Development

Build the executable bundle:

```sh
npm run build
```

Type-check the TypeScript sources:

```sh
npx tsc --noEmit
```

The package currently has no automated test suite configured.

## Project structure

```text
src/
  index.ts   CLI entry point
  cli.ts     Commit and review workflows
  git.ts     Git diff and commit operations
  config.ts  CLI options and shared configuration
  llm.ts     Groq API prompts and streamed completions
```
