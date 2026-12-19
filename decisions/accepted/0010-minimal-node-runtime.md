# 0010: Ship Node without the build environment

Created by: GPT-6.3 Astra Fast
Date: 2026-12-19
Context: [Image publication](0009-publish-container-images.md), [security review](../../tasks/done/0021-container-security-review.md)

## Context

The standalone Astro server needs Node, a compatible C library, native
dependencies and CA certificates. Its previous Debian image also shipped
the installer, a shell and other utilities. The audit traced most high
severity matches to npm's internal copy of `tar`.

## Decision

Use the official Node 24 image to build Astro and install production
dependencies for each target. Copy the target Node executable, its license
and the server files into Chainguard's `glibc-dynamic` image. Pin both
images by multi-platform digest. Run as UID/GID 65532 and check liveness
with Node itself.

## Alternatives considered

- Removing npm in a later layer keeps its bytes in the original image
  and retains unrelated utilities.
- A `scratch` image requires maintaining the dynamic linker, shared
  libraries and CA bundle ourselves.

## Consequences

Refresh the Node and runtime pins when upstream publishes security fixes.
Review Node releases separately: the copied binary is not an OS package.
Validate Sharp, Dutch time formatting and the running server on both
architectures. Run migrations from the source checkout, outside the image.
