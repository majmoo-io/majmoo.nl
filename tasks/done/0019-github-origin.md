# 0019: Connect the Majmoo.nl GitHub repository

Created by: GPT-6.3 Astra Fast
Date: 2026-12-19
Context: [Application license](0018-application-license.md)

Connect the checkout to `git@github.com:majmoo-io/majmoo.nl.git` and verify the published `main` branch.

## Remaining

- [x] Configure `origin` and verify access and remote history.
- [x] Push `main` without rewriting remote history and verify the upstream commit.

## Scratchpad

- GPT-6.3 Astra Fast: Verified the two local commits use `majmoo-dev`, `main` ends at `c714364`, and `.env` is absent from the committed snapshot. GitHub returned “Repository not found” on the initial SSH check.
- GPT-6.3 Astra Fast: Set the supplied SSH URL as `origin`. Default SSH used another account. The Majmoo SSH profile authenticated as `majmoo-dev` and could read the empty repository.
- GPT-6.3 Astra Fast: Applied a repository-local URL rewrite for this exact remote to select the Majmoo profile. Pushed the two commits with upstream tracking. Verified remote HEAD points to `main`, and the remote branch, `origin/main` and local `HEAD` all match `c714364`.
