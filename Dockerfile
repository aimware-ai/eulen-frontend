# syntax=docker/dockerfile:1
# Eulen's web frontend: the production build, served by Caddy with the headers of
# FRONTEND_TECH_STACK.md §8.2 and §8.3. Both images are pinned by digest, so every deploy is
# reproducible and the exact image can be tested locally (`e2e/auth-server/compose.yaml`).

FROM node:26-bookworm-slim@sha256:c54438ba7af5c051f986abcbd084d07111a0c442343f3c27941806a4dddcb57c AS build
WORKDIR /app
# pnpm at the exact version `package.json` names (Node 26 ships no Corepack).
RUN npm install --global pnpm@12.15.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# Patched dependencies (pnpm-workspace.yaml `patchedDependencies`): Lector, for the content policy.
COPY patches ./patches
RUN pnpm install --frozen-lockfile
COPY . .
# Public build configuration (src/vite-env.d.ts, .env.example): Railway passes service variables to a
# Dockerfile as build arguments. None of these is a secret.
ARG VITE_API_URL
ARG VITE_AUTH_URL
ARG VITE_STORAGE_URL
ARG VITE_TURNSTILE_SITE_KEY
ARG VITE_ENVIRONMENT
ARG VITE_SENTRY_DSN=""
ARG VITE_RELEASE=""
ARG VITE_SENTRY_TRACES_SAMPLE_RATE="0.1"
ARG VITE_FACEBOOK_SIGN_IN="true"
# Source-map upload to Sentry, when its credentials are given; the maps are deleted after upload
# (vite.config.ts). The token is a build argument because Railway's builder accepts no secret mount.
# It is declared in this stage alone, so neither it nor its history reaches the served image.
ARG SENTRY_ORG=""
ARG SENTRY_PROJECT=""
ARG SENTRY_AUTH_TOKEN=""
RUN pnpm build
# No source map, nor any copy of one, may reach the served files (§3.16).
RUN if find dist -name '*.map*' | grep -q .; then echo "Source maps left in dist/" >&2; exit 1; fi

FROM caddy:2@sha256:4851e54a46b206517c574821bb5cc67f170d2156041e9fbc4c9193b45e84a75b
COPY server/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/server/generated/csp.caddy /etc/caddy/csp.caddy
COPY --from=build /app/dist /srv
EXPOSE 8080
