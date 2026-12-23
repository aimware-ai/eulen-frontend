# syntax=docker/dockerfile:1
# Eulen's marketing site: the pre-rendered pages, served by Caddy with the headers of
# FRONTEND_TECH_STACK.md §8.2 and §8.3. Built from the repository's root (the site imports the app's
# typefaces and tokens, and the shared build tools), with the same pinned images as the app's.

FROM node:26-bookworm-slim@sha256:c54438ba7af5c051f986abcbd084d07111a0c442343f3c27941806a4dddcb57c AS build
WORKDIR /app
RUN npm install --global pnpm@12.15.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY site/package.json ./site/
COPY patches ./patches
RUN pnpm install --frozen-lockfile
COPY . .
# The `eulen-backend` origin Home reads the plans from, and the deployment's name (https is required
# in production); empty, the pages connect to their own origin only.
ARG VITE_API_URL=""
ARG VITE_ENVIRONMENT=""
RUN pnpm --filter eulen-site build

FROM caddy:2@sha256:4851e54a46b206517c574821bb5cc67f170d2156041e9fbc4c9193b45e84a75b
COPY site/server/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/site/server/generated/csp.caddy /etc/caddy/csp.caddy
COPY --from=build /app/site/dist/client /srv
EXPOSE 8080
