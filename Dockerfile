FROM node:22-alpine

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src

# Mount a volume here so step counts survive redeploys.
VOLUME ["/app/data"]

USER node
CMD ["node", "src/index.js"]
