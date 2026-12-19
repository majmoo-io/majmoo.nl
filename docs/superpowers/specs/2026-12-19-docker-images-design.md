# Majmoo.nl Docker images

The project needs a deployable artifact for Linux servers, including ARM hosts. Keep the existing Astro standalone Node server, PostgreSQL and S3 boundaries. Credentials belong to the running container. Migration and deployment stay separate from the build.

## Approaches

The selected approach uses a multi-stage Node 24 image and GitHub Container Registry. It keeps build tools and local configuration out of the runtime and gives each revision a pullable image. Running `npm ci` and building from source on every server leaves more dependencies and build work on the host. A single-platform image misses ARM hosts.

## Release contract

- Pull requests run diagnostics, unit tests, a production build, Chromium tests on the built app and a container smoke check. Use disposable test credentials and services. Pull requests cannot publish.
- The same checks gate publishing from `main` and version tags. Publish `ghcr.io/majmoo-io/majmoo.nl` for `linux/amd64` and `linux/arm64`. Tag main with `latest` and `sha-<short commit>`; a `v1.0.0` release gets its version tag and revision, without moving `latest`.
- Use the repository token for GHCR and grant package writes only to the publish job. Exclude developer secrets, use a non-root runtime and document the runtime environment and pre-deployment migration step.
