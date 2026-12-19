# 0021: Check local container security

Created by: GPT-6.3 Astra Fast
Date: 2026-12-19
Context: [Container release](0020-docker-images.md), [Dockerfile](../../Dockerfile)

Assess the current Majmoo.nl images using local checks and published security advisories. Report findings and scope without changing the release.

## Validation report: 743a57f

| Target | Critical | High | Medium | Low | Unknown |
| --- | ---: | ---: | ---: | ---: | ---: |
| Majmoo.nl, each of linux/amd64 and linux/arm64 | 1 | 31 | 113 | 89 | 10 |
| Local PostgreSQL 17.10, arm64 | 1 | 82 | 71 | 32 | 0 |
| Local Silo 2026-10-26, arm64 | 0 | 22 | 40 | 16 | 2 |
| Candidate PostgreSQL 17.12 Alpine, arm64 | 1 | 33 | 37 | 7 | 0 |
| Candidate Silo 2026-12-16, arm64 | 0 | 1 | 17 | 15 | 0 |

These are raw Trivy package/advisory matches, not counts of exploitable flaws. Both app architectures have the same 153 distinct advisory IDs across 244 matches. The local high/critical scanner gate failed; functional checks passed. No source, dependency, workflow or deployment changes were applied.

### Priorities

1. **Update local Silo first (high confidence).** [compose.yaml:21-34](../../compose.yaml#L21) starts `server /data` on a single pool. The vendor's **critical** [SN-2026-020](https://silo.pgsty.com/blog/security/20261110-bulk-delete-path-traversal/) affects single-pool releases through 2026-11-09. It can affect data outside an intended deletion scope and requires delete access. Fixed 2026-11-12. Exposure here is limited: loopback ports, private buckets, and the app only sends single-object deletes with generated keys (`src/server/flyers.ts:32-40`). This advisory does not appear in the Trivy counts. The remaining high match on the new image, CVE-2026-39414, is against the upstream MinIO module name; [Silo documents a complete fork fix in June](https://silo.pgsty.com/blog/security/cve-2026-39414/).
2. **Update local PostgreSQL (high confidence).** `postgres:17-alpine` resolved locally to **17.10**. The official [PostgreSQL 17 security list](https://www.postgresql.org/support/security/17/) includes core fixes in 17.11 and 17.12, e.g. CVE-2026-16239 and CVE-2026-120151. Trivy inventoried Alpine and `gosu`, not the source-built database engine. Both PostgreSQL images flag [CVE-2025-68121](https://pkg.go.dev/vuln/GO-2026-4337) in the Go 1.24.6 standard library of `gosu` 1.19, not the database. TLS session resumption by [this user-switching helper](https://github.com/tianon/gosu/blob/master/SECURITY.md) was not established. The candidate still has three BusyBox-related high matches for CVE-2026-124747 (1.38.0-r9, fixed in -r12); Trivy lacked Alpine 3.25 EOL metadata.

   Proposed [Compose](../../compose.yaml) changes for review. Both tags have amd64 and arm64 manifests. Only the arm64 candidates were scanned, not started or tested with existing data. Verify backups, migrations, bucket setup and flyer tests before replacing services.

   ```diff
   -    image: postgres:17-alpine
   +    image: postgres:17.12-alpine@sha256:84962f84a57fd2e6333de040999ad81cb6497e10bbf428579955fec06c5db325
   -    image: pgsty/silo:RELEASE.2026-10-26T00-00-00Z
   +    image: pgsty/silo:RELEASE.2026-12-16T00-00-00Z@sha256:e4c99e238f95c277084ff4ea3d1767cda5cd53739d1405d86f5bb6cfa5022d8f
   ```

3. **Shrink the application runtime (high confidence in inventory).** All 22 high matches with fixes are `tar@7.5.22` inside **npm 11.21.3**, not the app lockfile. Example: [CVE-2026-140240](https://github.com/advisories/GHSA-7c32-79xj-j3jp) affects `tar <8.0.2`. The Node 24.24.0 server starts via `node`, with no app request path to npm identified. Keep install tooling in build stages and omit npm from the final filesystem; also use a patched installer when available. A minimal alternative for review at [Dockerfile:19](../../Dockerfile#L19) removes it after installation, but leaves the original bytes in the parent layer:

   ```diff
   -RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev --no-audit --no-fund
   +RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev --no-audit --no-fund \
   +    && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx
   ```

   Debian Bookworm accounts for the other nine high matches (six IDs): dpkg 1.21.23 (CVE-2026-91094), gzip 1.12-1 (CVE-2026-41992), libacl1 2.3.1-3 (CVE-2026-54369), systemd libraries 252.39-1~deb12u2 (CVE-2026-16742), ncurses 6.4-4 (CVE-2025-69720) and perl-base 5.36.0-7+deb12u4 (CVE-2026-9538). No Bookworm fixes were listed. Some matches concern utilities absent from this slim image; `gzip` and `infocmp` are present. Compare a smaller maintained Node 24 runtime and rescan both architectures before release. The sole critical, [CVE-2023-45853](https://security-tracker.debian.org/tracker/CVE-2023-45853), does **not** apply to Bookworm's `zlib1g` binary: Debian did not build the affected MiniZip component and neither image listed MiniZip.
4. **Separate service privileges (high confidence).** In the disposable stack, PostgreSQL ran as UID 70 but `majmoo` was a database superuser. Silo ran as UID 0. `compose.yaml:7-9,25-29` and `.env.example:3-5,13-16` reuse bootstrap credentials for clients. Keep this local stack private. Use a separate migration role, limited runtime database grants and bucket-scoped S3 credentials, with separate test credentials. Verify data directory ownership before running Silo as non-root.

### Code and CI

- **Dependencies (moderate, high confidence):** `npm audit --package-lock-only` reported five affected package nodes in production and nine including development, zero high or critical. The three production advisories concern `astro@7.5.2 → svgo@4.1.0 → css-what@7.0.0` (`package-lock.json:5690`, CVE-2026-141399/141400/141401). No public CSS/SVG input path was identified. Update the parent chain to resolve `css-what >=8.1.0`. Development also includes `esbuild@0.18.20` through Drizzle Kit (`package-lock.json:2497`, [GHSA-67mh-4wv8-2f99](https://github.com/advisories/GHSA-67mh-4wv8-2f99), fixed 0.25.0). The affected development server is not the shipped entry point.
- **Logging (medium, high confidence in behavior):** `src/server/private.ts:27` passes the whole error to `console.error`. Private reference writes (`src/server/references.ts:67-79`) can pass through Drizzle's `postgres-js/session.js:33-45` and `pg-core/session.js:36-42`. `drizzle-orm@0.45.4/errors.js:10-16` embeds SQL and parameters in the error. A synthetic value appeared in Node's formatted error. Log a request ID and allowlisted error code instead. No actual disclosure was observed.
- **Request limits (low, high confidence):** `astro.config.mjs:9` inherits the 1 GiB default from `@astrojs/node@11.2.1` (`dist/index.js:77`). Authenticated JSON handlers buffer input before validation (`src/pages/api/private/events/[...key].ts:27-32`, `src/server/references.ts:35-42`). Cap JSON separately, apply rate limits at ingress and leave room for the existing 10 MiB flyer plus 64 KiB framing. No deployed proxy settings were available.
- **Controls checked:** bearer checks and `no-store` (`src/server/private.ts:9-32`), strict schemas, parameterized search and publication filters (`src/server/public-events.ts:106-162`), revision locking (`src/server/events.ts:128-140`), HTTPS-only social links, escaped template and calendar text, fixed calendar redirect destination, upload size/signatures and published flyer version checks. No confirmed injection, arbitrary file access, server-side URL fetching from reader input, authentication bypass or secret exposure in the reviewed flows. The raw SQL in `tests/migration.spec.ts:16-19` uses repository migration files in an isolated schema.
- **Workflows:** no high-risk trigger, shell interpolation, token scope or action pinning issue found. The two workflows pin all seven external uses to full SHAs, disable checkout credential persistence, grant read-only CI access, and limit `packages: write` to the gated publish job. CI smoke-tests a separate runner-native build (`.github/workflows/ci.yml:28,40-63`); publication rebuilds both targets (`.github/workflows/docker.yml:60-71`). For stronger assurance, scan and smoke-test each exact release digest before promoting it. Docker build checks passed; Trivy DS-0026 (low) notes no image `HEALTHCHECK`. Supply an external readiness probe or add a check.
- **Scope:** local source, five reachable commits, lockfile, both app targets, local arm64 services and candidate inventories. No confirmed credentials in Git or scanned image files/config. GHCR returned 403 for `sha-743a57f`; hosted image identity, deployment controls and hosted workflow execution remain unverified. No scanner suppressions were applied.

## Remaining

- [x] Identify available scanners, images, revision and registry access.
- [x] Wait for an explicit request to resume the audit after skill setup.
- [x] Check the code, dependencies, Git history, private API boundaries and CI release permissions.
- [x] Run diagnostics, unit and built browser tests against disposable data.
- [x] Check installed packages on both architectures and the local Compose service images against known advisories.
- [x] Check for embedded credentials, runtime privileges and configuration issues.
- [x] Reconcile the critical/high matches with vendor guidance and package paths; cross-check an image inventory and the local scanner gate.
- [x] Remove disposable services and temporary scanner artifacts after validation.
- [x] Verify and summarize the findings, remediation priorities and limitations.

## Scratchpad

- GPT-6.3 Astra Fast: Started a defensive local review of revision `743a57f`. No dedicated security skill is listed. Docker Scout is installed. GHCR returned 403 for `sha-743a57f`, so the registry digest cannot be verified.
- GPT-6.3 Astra Fast: Before the pause, ran a lockfile npm audit, Docker build checks and basic local container metadata and permissions checks. Exported temporary local image archives and verified the temporary Trivy binary version. No Trivy scan ran. User requested skills first; paused the audit and removed the temporary archives and binary. Do not resume on skill installation alone.
- GPT-6.3 Astra Fast: User requested validation of both the code and image after [skill setup](0022-security-skills.md). Resumed at `743a57f`. GHCR still returns 403, so verify local `majmoo:check` and the Compose images. Review scope: inventory, dependency and secret checks, security control review, runtime validation, second pass and report.
- GPT-6.3 Astra Fast: Clean temporary checkout: `npm ci`, Astro check (58 files, zero diagnostics), 75/75 unit tests and production build passed. Changed only disposable service port mappings and matching template URLs there to 55439/59039. Gitleaks 8.30.1 reported the same two generic matches across all five commits and the current tree: the `.env.example:14` placeholder and `README.md:359` lesson key. Neither is a credential.
- GPT-6.3 Astra Fast: Verified Trivy 0.77.0 archive and used its 2026-12-19 07:05 UTC database for local image archives. Both app architectures reported 1 critical and 31 high package matches. Debian's CVE-2023-45853 notes exclude Bookworm's zlib binaries; verify inventory separately. Dockerfile check: DS-0026 (low, no health check). Initial inspect template hit absent user fields for service images; check actual process IDs instead.
- GPT-6.3 Astra Fast: Migrations succeeded on the isolated stack. All 69 built Playwright tests passed. Rebuilt both targets from the checkout; last two layers differed from `majmoo:check`, so scanned both builds separately. Verified all layer IDs against the archives, identical vulnerability tuples, no MiniZip and no secret matches. ARM64 CycloneDX rescan reproduced all 29 distinct high/critical IDs in 32 SARIF results (gate exit 1).
- GPT-6.3 Astra Fast: Both fresh targets passed as UID 1000 with a read-only filesystem, zero effective capabilities and no new privileges. Sharp 0.35.6 loaded, Chromium agenda and artwork returned 200, no console or network errors, three anonymous private reads returned 401 and an authenticated search returned 200. No `.env`, `.git`, `.npmrc`, `src` or `tests` under `/app`.
- GPT-6.3 Astra Fast: Retried `docker top` with PID in the requested columns, checked PostgreSQL role permissions, and matched local service tags to the running images. Compared vendor advisories and scanned alternative arm64 digests without replacing local tags. Identified Silo's vendor-only advisory and the fork's upstream false positive. Removed disposable Compose resources and rebuild tag; original services remained healthy.
- GPT-6.3 Astra Fast: Second pass checked the JSON body limit in the installed adapter and confirmed Drizzle error formatting with a synthetic field. Matched report counts, candidate digests and all critical/high Debian IDs to the scan outputs. Verified temporary Docker resources absent, deleted the isolated checkout and scanner files, and confirmed the project remained at `743a57f`. Local validation complete; remediation suggestions above are unapplied.
