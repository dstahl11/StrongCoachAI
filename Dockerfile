# syntax=docker/dockerfile:1

# ---------- deps: install node_modules once ----------
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# ---------- builder: compile the Next app ----------
FROM node:22-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# ---------- init: one-shot schema apply + admin bootstrap ----------
# Runs as a short-lived compose service before the app starts. Has the full
# source + dev deps so drizzle-kit push and tsx scripts work.
FROM builder AS init
CMD ["npx", "tsx", "scripts/docker-init.ts"]

# ---------- runner: minimal production image ----------
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=3000

# tzdata: without it alpine ignores TZ and every "server time" reading is UTC,
# so a user whose profile has no timezone gets their digest hours off.
RUN apk add --no-cache tzdata && addgroup -S nodejs && adduser -S nextjs -G nodejs

# standalone server + static assets (not copied automatically by Next)
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public

USER nextjs
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/login >/dev/null 2>&1 || exit 1

CMD ["node", "server.js"]
