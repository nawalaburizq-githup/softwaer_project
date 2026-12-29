FROM node:22-bookworm-slim
WORKDIR /app/backend
ENV NODE_ENV=production

COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

COPY backend/server.js ./
COPY backend/config/ ./config/
COPY backend/src/ ./src/
COPY frontend/ /app/frontend/

USER node
CMD ["node", "server.js"]
