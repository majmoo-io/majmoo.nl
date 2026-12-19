# Security lesson: verify scanner matches against the shipped component

CreatedAt: 2026-12-19

Status: active

## Context

[Local validation 0021](../../tasks/done/0021-container-security-review.md) used Trivy 0.77.0 against Debian Bookworm, PostgreSQL Alpine and Silo.

## Issue and resolution

The scanner associated [MiniZip](https://security-tracker.debian.org/tracker/CVE-2023-45853) with a Debian binary built without it. It also matched an [already fixed upstream issue](https://silo.pgsty.com/blog/security/cve-2026-39414/) by Silo's Go module name while missing [Silo's own critical advisory](https://silo.pgsty.com/blog/security/20261110-bulk-delete-path-traversal/).

## Preventive guidance

Keep raw counts. Verify the affected binary, fork revision and vendor release notes separately. Check the [PostgreSQL server version](https://www.postgresql.org/support/security/) even if package inventory only lists Alpine and helper binaries. Reevaluate on each base or service change.
