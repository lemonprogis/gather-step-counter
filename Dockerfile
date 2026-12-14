# Built on plain Alpine with Alpine's Node.js package rather than the official
# node image: the official image bundles npm, yarn and corepack, and their
# dependencies are where nearly all of its security-scanner findings come from.
# The bot never runs them, so the final image doesn't include any of them.

# ── Stage 1: install dependencies (npm lives only here) ─────────────────────
FROM alpine:3.25 AS deps
RUN apk add --no-cache nodejs npm
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# ── Stage 2: what actually runs ─────────────────────────────────────────────
FROM alpine:3.25
# apk upgrade picks up Alpine security fixes released since the base image was built.
RUN apk upgrade --no-cache && apk add --no-cache nodejs \
 && addgroup -S -g 1000 node && adduser -S -D -H -u 1000 -G node node

ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY src ./src

# Step counts are saved in /app/data. Mount a volume here so they survive
# redeploys. The folder is created here, owned by the unprivileged "node"
# user, so new Docker volumes mounted on it are writable by the bot.
RUN mkdir -p /app/data && chown node:node /app/data

USER node
CMD ["node", "src/index.js"]
