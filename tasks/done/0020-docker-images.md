# 0020: Check and publish multi-platform Docker images

Created by: GPT-6.3 Astra Fast
Date: 2026-12-19
Context: [Design](../../docs/superpowers/specs/2026-12-19-docker-images-design.md), [plan](../../docs/superpowers/plans/2026-12-19-docker-images.md)

Build a Node 24 image of Majmoo.nl, verify changes in GitHub Actions and publish tested images to GitHub Container Registry.

## Remaining

- [x] Record the approved design and implementation plan, and confirm the execution workspace.
- [x] Build and smoke-test the non-root runtime with credentials supplied at startup.
- [x] Run the app checks on pull requests and gate multi-platform publication on those checks.
- [x] Verify tagging and permissions, document usage, review and hand off.

## Scratchpad

- GPT-6.3 Astra Fast: User approved a multi-stage image, pull-request CI and GHCR publication with latest, revision and version tags for amd64/arm64. Baseline `c714364`: 75 unit tests pass; both Compose services are healthy. Buildx supports both requested platforms. Three unrelated local task records are untracked.
- GPT-6.3 Astra Fast: Recorded the release contract and two-step plan. The reusable check consumes the same port, dependencies and runtime variables that the Dockerfile provides.
- GPT-6.3 Astra Fast: User selected inline implementation with one independent review on a feature branch in this checkout, then merge and push main after successful checks. Switched to `ci/docker-images` at `c714364`. Confirmed remote and identity.
- GPT-6.3 Astra Fast: Baseline Docker build failed with the expected missing Dockerfile. Added a narrow build context, native builder, per-target production install and non-root standalone runtime.
- GPT-6.3 Astra Fast: Buildx checked and loaded both platforms. Inspected an exported context (no local settings) and both runtimes (UID 1000, matching native Sharp). The first emulated amd64 request raced startup: logs confirmed the server was not yet listening. Added bounded readiness retries to the external probe. Both platforms served the agenda and SVG (200) and correctly handled anonymous/authenticated API requests (401/200) against the test services. Documented ports, environment and migrations.
- GPT-6.3 Astra Fast: Image commit `3946ea6`. Clean checkout lacked the non-interactive environment generator and actionlint found no workflows. Extracted the README generator, added reusable CI and push-only Docker publication, documented the triggers and GHCR access. Action revisions verified against the upstream releases.
- GPT-6.3 Astra Fast: The first placeholder check matched the explanatory comment; checking parsed values verified all settings, distinct credentials, mode 0600, password reuse and overwrite refusal. Ran the tag step in Linux Bash: main and version tags gave the expected outputs; pull refs, feature branches, prereleases and other tags were rejected. actionlint 1.7.12 passed. A clean clone with dedicated Compose volumes and alternate host ports passed npm ci, diagnostics, 75 unit tests, build, migrations, 69 built browser tests and the workflow smoke step using curl on Docker's Linux host network.
- GPT-6.3 Astra Fast: The workflow cleanup removed only the disposable project; original Compose services healthy. Commit `bac52a0`, zero actionlint errors, clean diff and no Gitleaks matches on the two new commits. GitHub CLI cannot read this repository as its current account (404); SSH for the project is configured separately.
- GPT-6.3 Astra Fast: Recorded [decision 0009](../../decisions/accepted/0009-publish-container-images.md). Git dry run confirmed fast-forward access via the Majmoo SSH profile. The registry did not return a `latest` manifest before the first publication.
- GPT-6.3 Astra Fast: Independent review raised release deletion, stale reruns and queue limits. The GitHub expression evaluator, documented queue semantics and shell cases reproduced all three. Local HTTP fixtures also reproduced false positives on redirects, a truncated agenda and missing token. Added deletion guard, queued builds, a live main SHA lookup, exact status checks and a successful authenticated check. GitHub's published schema supports `queue: max`; actionlint 1.7.12 still rejects the new key.
- GPT-6.3 Astra Fast: All review cases passed after the fixes. GitHub's `@actions/workflow-parser` 0.3.62 accepted both workflows; actionlint gave no other diagnostics. Re-ran 75 unit and 69 built browser tests and the strengthened container smoke test with fresh PostgreSQL and S3. The first hosted run and registry write require the approved push; see [Docker runs](https://github.com/majmoo-io/majmoo.nl/actions/workflows/docker.yml) for the result.
