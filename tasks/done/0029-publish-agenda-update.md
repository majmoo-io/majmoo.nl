# 0029: Publish the agenda update and Docker image

Created by: GPT-6.3 Astra Fast
Date: 2026-12-19
Context: [Docker releases](../../decisions/accepted/0009-publish-container-images.md), [workflow](../../.github/workflows/docker.yml)

Push the pending runtime, language and livestream changes to GitHub and release a new Docker revision through the existing pipeline.

## Remaining

- [x] Verify Git identities, checkout, remote history and image tagging.
- [x] Check the release snapshot for secrets, run the application checks and verify the built reader.
- [x] Commit as `majmoo-dev`, check both Linux images locally and push `main`.
- [x] Verify the remote commit.
- [x] Confirm the Docker workflow for `f156056` passed and both Linux platforms were published to GHCR.

## Scratchpad

- GPT-6.3 Astra Fast: Local and remote main start at `743a57f` with no version tags. Both identities resolve to `majmoo-dev`. A main push requests a seven-character revision tag and latest. SSH can read the remote, but the current GitHub CLI account cannot resolve the repository or list runs (404), and GHCR denies access to latest (403).
- GPT-6.3 Astra Fast: Initial diff check, npm audit (zero findings), 110 unit tests, production build, TypeScript and Astro checks passed. Started the full built-server suite.
- GPT-6.3 Astra Fast: All 84 built-server Playwright tests passed. Removed trailing spaces from two Markdown security notes. The prior local Git setup records (0016, 0017 and 0019) are outside this release.
- GPT-6.3 Astra Fast: Trivy found no secrets in the first staged snapshot. Its 97 unit tests and Astro checks passed independently. Committed the security work as `097c1de` with both identities verified. Added the missing `0011` upgrade note alongside `0009` and `0010`.
- GPT-6.3 Astra Fast: Verified all 191 files in the release snapshot match the checkout, only the placeholder `.env.example` is included, and Trivy reported no secrets. Committed the agenda changes as `f156056` with both identities verified. Applied all 12 migrations to a fresh temporary PostgreSQL database using the migration role.
- GPT-6.3 Astra Fast: Built `majmoo:sha-f156056` from the exact committed tree, local index `sha256:769039f25ebbbcbfa62523bfc16f41b4996ed6e2dc17b76cd35ad70f03795a5a`. Trivy 0.77.0 found zero vulnerabilities or secrets across 278 packages per architecture. Both restricted Linux containers (amd64 and arm64) passed health, Sharp, authentication, publishing, language filtering and livestream checks using the application database role. Removed the disposable services, network, scanner volume, snapshots and exports; kept the revision image.
- GPT-6.3 Astra Fast: Pushed `743a57f..f156056` to `main`. Remote HEAD, remote main, origin/main and local HEAD all match `f156056f23fdf18356cc22f87e9f180153075212`. The workflow runs endpoint for that SHA returned 404 and `ghcr.io/majmoo-io/majmoo.nl:sha-f156056` returned 403. With access, check [Docker runs](https://github.com/majmoo-io/majmoo.nl/actions/workflows/docker.yml) and inspect that revision and `latest` if still current. The local index is separate from the hosted build.
- GPT-6.3 Astra Fast: Once the repository was public, [Docker run 50533547940](https://github.com/majmoo-io/majmoo.nl/actions/runs/50533547940) confirmed both scans and smoke tests passed. The publish job verified `sha256:82b31176efb569e6bcddb81d96f5b4e8fb588cd5a832c0c316f98cd3ecd2aa05` and completed two digest-preserving manifest list writes for `sha-f156056` and `latest`. Verified artifact `17327792856` against its GitHub checksum, the index and all referenced blobs, including both attestation manifests. Both Linux configs identify the full `f156056` commit. The workflow publishes packages. No Git tags existed before or after the visibility change. Direct pull access was tracked separately during deployment.
