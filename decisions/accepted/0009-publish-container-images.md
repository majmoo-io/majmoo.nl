# 0009: Publish the standalone Node server to GHCR

Created by: GPT-6.3 Astra Fast
Date: 2026-12-19
Context: [Astro server](0002-use-astro.md), [image release contract](../../docs/superpowers/specs/2026-12-19-docker-images-design.md)

## Context

The same revision must run on Linux amd64 and arm64 hosts without building from source on each machine or sharing deployment credentials with the builder.

## Decision

Publish the Node 24 standalone server to GitHub Container Registry after CI passes. Reuse the pull-request checks for `main` and version tags. Give only the publishing job permission to write packages. Keep `latest` tied to `main`.

## Alternatives considered

Building on the target server would require development tools and separate builds for each deployment. An amd64-only image would require emulation on ARM servers.

## Consequences

Deployments supply database, storage and publishing settings at runtime. Apply migrations once per release from the same source revision. Publishing an image does not deploy the site.
