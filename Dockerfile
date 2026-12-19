# syntax=docker/dockerfile:1

# Astro's output is portable. Compile it once on the builder's native platform.
FROM --platform=$BUILDPLATFORM node:24-bookworm-slim AS build
WORKDIR /app
ENV ASTRO_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY astro.config.mjs tsconfig.json ./
COPY src/ src/
COPY public/ public/
RUN npm run build

# Install native dependencies for each target, never copy the builder's modules.
FROM node:24-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4321
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev --no-audit --no-fund
COPY --from=build /app/dist/ dist/
COPY LICENSE THIRD_PARTY_NOTICES.md ./
USER node
EXPOSE 4321
CMD ["node", "dist/server/entry.mjs"]
