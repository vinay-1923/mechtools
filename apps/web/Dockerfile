# syntax=docker/dockerfile:1

FROM node:20-alpine AS deps
WORKDIR /repo
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/package.json
COPY apps/backend/package.json apps/backend/package.json
COPY packages/shared/package.json packages/shared/package.json
# --ignore-scripts: apps/web's postinstall patches node_modules using its own
# source (scripts/fix-styled-jsx-react.js), which isn't copied into this
# layer — only package.json is, to keep the dependency layer cache-friendly.
# The patch runs explicitly in the `build` stage instead, once the real
# source is present. (apps/backend/package.json is copied too — without the
# full workspace topology on disk, npm ci fails to hoist shared devDeps
# like typescript into node_modules/.bin correctly.)
RUN npm ci --ignore-scripts --workspace apps/web --workspace packages/shared --include-workspace-root

FROM node:20-alpine AS build
WORKDIR /repo
COPY --from=deps /repo/node_modules ./node_modules
# apps/mobile pins a different React major version than this app, so npm
# nests `next`/`react`/`react-dom` under apps/web/node_modules instead of
# hoisting them to the root — both copies are required for `next build` to
# resolve its own dependencies.
COPY --from=deps /repo/apps/web/node_modules ./apps/web/node_modules
COPY package.json package-lock.json ./
COPY packages/shared packages/shared
COPY apps/web apps/web
RUN node apps/web/scripts/fix-styled-jsx-react.js
RUN npm run build --workspace packages/shared
ARG NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
RUN npm run build --workspace apps/web

FROM node:20-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /repo
RUN addgroup -S mechtools && adduser -S mechtools -G mechtools
COPY --from=deps /repo/node_modules ./node_modules
COPY --from=build /repo/apps/web ./apps/web
COPY --from=build /repo/packages/shared ./packages/shared
RUN chown -R mechtools:mechtools /repo
USER mechtools
WORKDIR /repo/apps/web
EXPOSE 3000
CMD ["npm", "run", "start"]
