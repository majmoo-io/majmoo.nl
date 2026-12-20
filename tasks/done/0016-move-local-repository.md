# 0016: Move Majmoo.nl under the Majmoo Git profile

Created by: GPT-6.3 Astra Fast
Date: 2026-12-19
Context: [Local Git setup](0015-local-git.md)

Move the existing checkout under the Majmoo Git profile and rewrite the initial commit with `majmoo-dev` as author and committer.

## Remaining

- [x] Move the whole checkout and verify the destination's Git profile.
- [x] Rewrite the committer and compare the author, tree and message to the original.
- [x] Update the author too and verify both identities against the Majmoo profile.

## Scratchpad

- GPT-6.3 Astra Fast: Confirmed one local root commit `6c73a7c` on main, a clean checkout, no remotes and a free destination on the same filesystem. The destination directory selects the existing `majmoo-dev` Git profile.
- GPT-6.3 Astra Fast: Moved the directory and session. The checkout, `.git` and `.env` kept their original filesystem identities. The committer check failed: global user settings follow the folder-specific include and override it. Applying the same include last in a command-scoped test resolved both name and email.
- GPT-6.3 Astra Fast: Included the existing Majmoo profile in this checkout's local Git configuration. Verified its effective committer name and email and confirmed no tracked or staged changes.
- GPT-6.3 Astra Fast: Rewrote `6c73a7c` to `adc400a`. Compared raw commit objects: only the committer name and email changed. Verified one root commit on `main`, the old path absent and `.env` intact and ignored. Kept this record outside the rewritten snapshot.
- GPT-6.3 Astra Fast: User clarified that the author should also be `majmoo-dev`. Confirmed both effective Git identities match the Majmoo profile.
- GPT-6.3 Astra Fast: Amended the single commit to `9707b52`. Verified both stored names and emails against the Majmoo profile. The raw commit comparison confirmed only the author identity changed from `adc400a`.
