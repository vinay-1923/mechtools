# syntax=docker/dockerfile:1

FROM node:20-alpine AS deps
WORKDIR /repo
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN npm ci --workspace apps/web --workspace packages/shared --include-workspace-root

FROM node:20-alpine AS build
WORKDIR /repo
COPY --from=deps /repo/node_modules ./node_modules
COPY package.json package-lock.json ./
COPY packages/shared packages/shared
COPY apps/web apps/web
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
