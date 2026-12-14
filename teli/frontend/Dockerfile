FROM node:20-alpine AS base

FROM base AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app
COPY package.json ./
COPY core/shared-web/package.json ./core/shared-web/
COPY teli/frontend/package.json ./teli/frontend/
RUN npm install --workspace=core/shared-web --workspace=teli/frontend

FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY core/shared-web ./core/shared-web
COPY teli/frontend ./teli/frontend
ENV NEXT_TELEMETRY_DISABLED 1
RUN npm --workspace=teli/frontend run build

FROM base AS runner
WORKDIR /app
ENV NODE_ENV production
ENV NEXT_TELEMETRY_DISABLED 1
ENV PORT 3003
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs
COPY --from=builder /app ./
USER nextjs
EXPOSE 3003
CMD ["npm", "--workspace=teli/frontend", "run", "start"]
