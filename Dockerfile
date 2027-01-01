FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:24-bookworm-slim
WORKDIR /app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json server.ts ./
COPY src/library.ts ./src/library.ts
RUN mkdir /data && chown node:node /data
USER node
ENV HOST=0.0.0.0 PORT=4190 CLUB_DB=/data/prime.sqlite
VOLUME ["/data"]
EXPOSE 4190
CMD ["node","server.ts"]
