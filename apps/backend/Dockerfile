# syntax=docker/dockerfile:1

# ---- deps ---------------------------------------------------------------
FROM node:20-alpine AS deps
WORKDIR /repo
COPY package.json package-lock.json ./
COPY apps/backend/package.json apps/backend/package.json
# apps/web's package.json is copied too (even though this image never
# installs its dependencies) — without the full workspace topology on disk,
# `npm ci --workspace` fails to hoist shared devDependencies like
# typescript/@nestjs/cli/prisma into node_modules/.bin at all.
COPY apps/web/package.json apps/web/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN npm ci --workspace apps/backend --workspace packages/shared --include-workspace-root

# ---- build ---------------------------------------------------------------
FROM node:20-alpine AS build
WORKDIR /repo
RUN apk add --no-cache openssl
COPY --from=deps /repo/node_modules ./node_modules
COPY package.json package-lock.json ./
COPY packages/shared packages/shared
COPY apps/backend apps/backend
RUN npm run build --workspace packages/shared
RUN npm run prisma:generate --workspace apps/backend
RUN npm run build --workspace apps/backend

# ---- runtime ---------------------------------------------------------------
FROM node:20-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /repo
RUN apk add --no-cache openssl
RUN addgroup -S mechtools && adduser -S mechtools -G mechtools
# Copied from `build`, not `deps` — this is the node_modules tree *after*
# `prisma generate` has written the query engine into node_modules/.prisma.
COPY --from=build /repo/node_modules ./node_modules
COPY --from=build /repo/apps/backend/dist ./apps/backend/dist
COPY --from=build /repo/apps/backend/prisma ./apps/backend/prisma
COPY --from=build /repo/packages/shared/dist ./packages/shared/dist
COPY apps/backend/package.json ./apps/backend/package.json
RUN mkdir -p /repo/apps/backend/uploads && chown -R mechtools:mechtools /repo
USER mechtools
WORKDIR /repo/apps/backend
EXPOSE 4000
CMD ["node", "dist/main.js"]
