FROM node:22-bookworm-slim AS ui
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

FROM node:22-bookworm-slim
WORKDIR /app/backend
ENV NODE_ENV=production

COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

COPY backend/server.js ./
COPY backend/config/ ./config/
COPY backend/src/ ./src/
COPY --from=ui /app/frontend/dist/browser/ /app/frontend/dist/browser/

USER node
CMD ["node", "server.js"]
