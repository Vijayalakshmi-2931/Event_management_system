FROM node:22-bookworm-slim

WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
# The app includes a Node built-in SQLite fallback; omit the optional native addon
# so image builds do not depend on a compiler toolchain.
RUN npm ci --omit=dev --omit=optional

COPY src ./src
RUN mkdir -p /app/data && chown -R node:node /app

USER node
EXPOSE 3000
CMD ["node", "src/server.js"]
