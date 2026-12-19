# Security memory: Majmoo.nl image boundaries

CreatedAt: 2026-12-19

Status: active

## Context

[Local validation 0021](../../tasks/done/0021-container-security-review.md) covered the [standalone image](../../Dockerfile) and the [local service images](../../compose.yaml).

## Key fact

`npm audit` covers the project lockfile. `/app/node_modules` is the project tree; `/usr/local/lib/node_modules/npm/node_modules` belongs to the Node build image. Changing the project lockfile does not upgrade the latter. The [minimal runtime](../../decisions/accepted/0010-minimal-node-runtime.md) excludes npm. PostgreSQL and Silo are separate development and CI services.

## Reuse guidance

Group matches by installed path and target platform. [CI](../workflows/ci.yml) scans the platform images from one OCI archive. [Publication](../workflows/docker.yml) verifies the index digest before promoting it. Compare that digest with the deployed image index. A local scan alone does not establish GHCR contents.
