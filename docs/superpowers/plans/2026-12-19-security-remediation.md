# Security Remediation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Resolve the security review findings, prioritizing the public server and images over local infrastructure.

**Architecture:** Keep the existing Astro server and external runtime settings. Package the server without an installer or shell and check the artifacts before assigning release tags. Keep disposable development infrastructure separate from the published image.

**Tech Stack:** Node 24, Astro, PostgreSQL, S3, Docker Buildx, Trivy and GitHub Actions.

**Spec:** [Audit findings and recommended fixes](../../../tasks/done/0021-container-security-review.md), [release contract](../specs/2026-12-19-docker-images-design.md).

## Global Constraints

- Preserve the Linux amd64 and arm64 targets and the GHCR release and permission rules.
- Use fresh local credentials and volumes for all integration tests.
- Keep authentication ahead of body handling and preserve valid 10 MiB flyers.

## Review Focus

- Handle a streamed JSON request without trusting Content-Length.
- Keep SQL parameters and internal errors out of logs and client responses.
- Load native modules and serve the app with a read-only filesystem on both architectures.
- Only promote artifacts that passed checks, including during reruns.
- Verify fresh development and test clients only access their assigned resources.

### Task 1: API

- [x] In `tests/private.test.ts`, demonstrate sensitive error formatting and the missing JSON bound.
- [x] Use `src/server/private.ts` and the event/reference handlers to redact internal errors and reject oversized JSON. Bound the standalone adapter in `astro.config.mjs`.
- [x] Run `npm test` and the built publishing, reference and flyer browser tests. Expect 401 on missing auth, 400 on malformed input and 413 above the byte limit.
- [x] Verify and fix public query failure logging on the standalone server, including streamed pages.

### Task 2: Dependencies

- [x] Check `npm audit` with and without development dependencies and verify affected paths.
- [x] Resolve the CSS parser and Drizzle tooling advisories in `package.json` and `package-lock.json`. Verify `npm ci`, both audits, migrations and the production build.

### Task 3: Runtime

- [x] Confirm npm, a shell and the missing health check in the previous runtime.
- [x] In `Dockerfile`, separate the install and runtime stages. Include the target Node executable and license, production dependencies, application and notices.
- [x] Build and inspect both targets, run Trivy on the exact local archives, verify health, Sharp, SSR and authentication under restricted Docker settings.

### Task 4: CI and releases

- [x] Update `.github/workflows/ci.yml` and `.github/workflows/docker.yml` to check dependencies and gate the release images before promotion.
- [x] Validate the YAML, scan failure handling, tag behavior and smoke checks without publishing.
- [x] Run the image smoke checks with the scoped app client after applying migrations as the migration role.

### Task 5: Development services and integration

- [x] Update `compose.yaml`, local provisioning and client configuration for the audited service versions and narrower access.
- [x] Test migrations and permissions with a dedicated Compose project. Check the existing setup upgrade path with throwaway fixtures.
- [x] Document operating settings in `README.md`. Run `npm run check`, `npm test`, `npm run build`, `npm run e2e` and `E2E_BUILT=1 npm run e2e` in the integrated checkout. Review the diff and remove test resources.
