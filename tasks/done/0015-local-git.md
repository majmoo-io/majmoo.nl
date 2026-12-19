# 0015: Set up local Git history

Created by: GPT-6.3 Astra Fast
Date: 2026-12-19
Context: [Ignore rules](../../.gitignore)

Start versioning the existing Majmoo.nl project locally, including setup templates and excluding local secrets and build outputs.

## Remaining

- [x] Initialise a repository on `main`.
- [x] Check the project files, ignore rules and initial snapshot.

## Scratchpad

- GPT-6.3 Astra Fast: Confirmed the project has no enclosing Git repository. The configured initial branch is main and the Git author identity is available.
- GPT-6.3 Astra Fast: Initialised Git on `main`. Existing ignore rules exclude `.env`, local variants, generated assets, installed packages, test reports and scratch directories. Reviewed 147 candidate files; no local credential values or credential-pattern matches. `.env.example` contains placeholders.
- GPT-6.3 Astra Fast: Verified the initial index against the working files: 147 files, no ignored files staged, no untracked project files, only the example environment template, and a clean `git diff --cached --check`. No remote configured.
