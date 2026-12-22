# syntax=docker/dockerfile:1@sha256:572cebbc2b15e6f84c077742952674889cb63cd5e9b80abdffcbe587b6f19183

ARG NODE_IMAGE=node:24.24.0-trixie-slim@sha256:fc3d17e5f2086c620cceb5410af6a7b1e44e6e3079865fbd991101784c896fe6

# Astro's output is portable. Compile it once on the builder's native platform.
FROM --platform=$BUILDPLATFORM ${NODE_IMAGE} AS build
WORKDIR /app
ENV ASTRO_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY astro.config.mjs tsconfig.json ./
COPY src/ src/
COPY public/ public/
RUN npm run build

# Install native dependencies for each target, never copy the builder's modules.
FROM ${NODE_IMAGE} AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev --no-audit --no-fund

FROM cgr.dev/chainguard/glibc-dynamic@sha256:b5a44dcc898ff8303843118ace1c0ff7be53b260915e3fae8a38112528de4c22 AS runtime
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4321
COPY --from=dependencies /usr/local/bin/node /usr/local/bin/node
COPY --from=dependencies /usr/local/LICENSE /usr/local/LICENSE
COPY --from=dependencies /app/node_modules/ node_modules/
COPY --from=build /app/dist/ dist/
COPY --from=build /app/src/channel/ src/channel/
COPY --from=build /app/src/catalog/recurrence.ts /app/src/catalog/languages.ts /app/src/catalog/location.ts /app/src/catalog/links.ts /app/src/catalog/schedule.ts src/catalog/
COPY --from=build /app/src/server/event-details.ts src/server/
COPY package.json LICENSE THIRD_PARTY_NOTICES.md ./
USER 65532:65532
EXPOSE 4321
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["node", "-e", "fetch(`http://127.0.0.1:${process.env.PORT}/brand/majmoo-mark.svg`, {method: 'HEAD', redirect: 'error'}).then(r => process.exit(r.ok ? 0 : 1))"]
CMD ["node", "dist/server/entry.mjs"]
