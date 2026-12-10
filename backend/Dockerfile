FROM node:24-slim AS deps

WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci

FROM node:24-slim AS runtime

ENV NODE_ENV=production
ENV SERVER_HOST=0.0.0.0
ENV SERVER_PORT=4000

WORKDIR /app

COPY --from=deps /app/backend/node_modules ./backend/node_modules
COPY backend/package*.json ./backend/
COPY backend/tsconfig.json ./backend/
COPY backend/src ./backend/src
COPY backend/certs ./backend/certs
COPY frontend/public/data ./frontend/public/data
COPY frontend/public/geojson ./frontend/public/geojson

RUN mkdir -p /app/backend/data && chown -R node:node /app

USER node

EXPOSE 4000

HEALTHCHECK --interval=20s --timeout=5s --start-period=15s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:4000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]

CMD ["./backend/node_modules/.bin/tsx", "backend/src/index.ts"]
