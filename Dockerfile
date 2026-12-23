FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build:vendor

FROM node:20-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY server.js ./server.js
COPY lib ./lib
COPY routes ./routes
COPY public ./public
COPY --from=build /app/public/vendor ./public/vendor

# 0.0.0.0 so Docker's port-forwarding (via the container's bridge interface) can
# reach it; the actual loopback-only guarantee comes from docker-compose's
# "127.0.0.1:" host-side port mapping, not from this bind address.
ENV HOST=0.0.0.0
ENV PORT=7417
ENV WEBS_ROOT=/webs
ENV STATE_DIR=/appstate

EXPOSE 7417

CMD ["node", "server.js"]
