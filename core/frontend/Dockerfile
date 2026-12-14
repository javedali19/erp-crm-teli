FROM node:20-alpine AS base

FROM base AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app
COPY package.json ./
COPY core/shared-web/package.json ./core/shared-web/
COPY core/frontend/package.json ./core/frontend/
RUN npm install --workspace=core/shared-web --workspace=core/frontend

FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY core/shared-web ./core/shared-web
COPY core/frontend ./core/frontend
ENV NEXT_TELEMETRY_DISABLED 1
RUN npm --workspace=core/frontend run build

FROM base AS runner
WORKDIR /app
ENV NODE_ENV production
ENV NEXT_TELEMETRY_DISABLED 1
ENV PORT 3000
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs
COPY --from=builder /app ./
USER nextjs
EXPOSE 3000
CMD ["npm", "--workspace=core/frontend", "run", "start"]
