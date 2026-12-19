# Docker Images Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publish tested Majmoo.nl images from GitHub Actions.

**Architecture:** A multi-stage build packages the standalone server. A reusable CI workflow gates the Docker publisher.

**Tech Stack:** Node 24, Astro, Playwright, Compose, Buildx, GitHub Actions, GHCR.

**Spec:** [Docker images](../specs/2026-12-19-docker-images-design.md)

## Global Constraints

- Linux amd64 and arm64; no build-time credentials.
- Pull requests are read-only. Only the publish job writes packages.
- Keep local test and development services separate.

## Review Focus

- A local `.env` must not enter the build context.
- The non-root process must serve SSR and static assets with only runtime settings.
- Native dependencies must match the target architecture.
- An untrusted PR or failed check must not publish.
- A version tag must not move `latest`.

---

### Task 1: Package the application

**Files:** `Dockerfile`, `.dockerignore`, `README.md`.

**Interfaces:** Node 24 standalone server on port 4321 with runtime environment from the README.

- [x] Run `docker buildx build --load -t majmoo:check .` before implementation. Expected: no Dockerfile.
- [x] Allowlist build inputs and copy the built server, client, production dependencies and notices into the runtime.
- [x] Build locally for both platforms. Inspect image user, files and architecture. Start the server against isolated resources and check `/`, an asset and unauthenticated `/api/private/events` for 200, 200 and 401.
- [x] Document runtime configuration and commit the image changes.

### Task 2: Gate CI and publishing

**Files:** `.github/workflows/ci.yml`, `.github/workflows/docker.yml`, `README.md`, and any shared setup or smoke scripts under `scripts/`.

**Interfaces:** Consumes Task 1's image. Produces `ghcr.io/majmoo-io/majmoo.nl` with the release contract's tags.

- [ ] Exercise the missing CI setup on a clean checkout before adding the workflows.
- [ ] Add reusable checks, ephemeral services, container verification and a gated multi-platform publisher with narrowly scoped permissions.
- [ ] Validate with `actionlint`, run the check commands against the isolated test resources and verify main, PR and tag handling without publishing.
- [ ] Document triggers, tags and permissions. Commit and review all changes before publication.
