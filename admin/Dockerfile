# syntax=docker/dockerfile:1
# Eulen's admin: the staff's single-page app, served by Caddy with the console service behind `/api`
# (admin/server/Caddyfile). Built from the repository's root (it shares the app's components, tokens and
# build tools), with the same pinned images as the app's. It takes no build argument: nothing about the
# deployment is in the page, and `CONSOLE_URL` is read when the server starts.

FROM node:26-bookworm-slim@sha256:c54438ba7af5c051f986abcbd084d07111a0c442343f3c27941806a4dddcb57c AS build
WORKDIR /app
RUN npm install --global pnpm@12.15.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY admin/package.json ./admin/
COPY patches ./patches
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm --filter eulen-admin build

FROM caddy:2@sha256:4851e54a46b206517c574821bb5cc67f170d2156041e9fbc4c9193b45e84a75b
COPY admin/server/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/admin/server/generated/csp.caddy /etc/caddy/csp.caddy
COPY --from=build /app/admin/dist /srv
EXPOSE 8080
