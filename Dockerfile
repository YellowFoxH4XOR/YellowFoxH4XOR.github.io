# syntax=docker/dockerfile:1

# ---- deps: install node_modules from lockfile ----
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# ---- builder: compile the Next.js app (output: "standalone") ----
FROM node:22-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
ARG NEXT_PUBLIC_SITE_URL
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL
# Match the deployed content to the checkout before notifying search engines.
RUN find src public content docs-tech-blogs -type f -print0 | xargs -0 sha256sum | LC_ALL=C sort | sha256sum | cut -c1-64 > /tmp/revision && mv /tmp/revision public/site-revision.txt
RUN npm run build

# ---- runner: minimal image that serves the standalone server ----
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# Run as a non-root user.
RUN addgroup -g 1001 -S nodejs && adduser -S nextjs -u 1001

# public/ holds static assets (images, favicons); .next/static holds the build
# output; standalone/ holds server.js + the traced minimal node_modules.
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
# Global search reads the same committed metadata snapshot at request time.
# No RSS fetch or external network dependency is introduced into the server.
COPY --from=builder --chown=nextjs:nodejs /app/docs-tech-blogs ./docs-tech-blogs

USER nextjs
EXPOSE 3000

# Lets Coolify (and Docker) know when the app is actually ready to serve.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/ >/dev/null 2>&1 || exit 1

CMD ["node", "server.js"]
