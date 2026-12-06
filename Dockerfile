# Production container for FestForge (Node 22+ includes built-in node:sqlite, no native build needed)
FROM node:22-slim AS client-build
WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

FROM node:22-slim
WORKDIR /app
COPY server/package*.json ./server/
RUN npm ci --prefix server --omit=dev --omit=optional
COPY server/src ./server/src
COPY --from=client-build /app/client/dist ./client/dist

RUN mkdir -p /data
ENV NODE_ENV=production \
    PORT=4000 \
    DB_FILE=/data/festforge.db

EXPOSE 4000
CMD ["node", "server/src/index.js"]
