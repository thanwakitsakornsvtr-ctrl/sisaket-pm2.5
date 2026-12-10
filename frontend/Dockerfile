FROM node:24-slim AS builder

WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci

WORKDIR /app
COPY .env.example ./.env
COPY frontend ./frontend

RUN npm --prefix frontend run build

FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime

COPY --from=builder /app/frontend/dist /usr/share/nginx/html
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 8080

HEALTHCHECK --interval=20s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/ >/dev/null 2>&1 || exit 1
