FROM node:24-bookworm-slim AS build
WORKDIR /convene/app
ENV NEXT_TELEMETRY_DISABLED=1
COPY app/package*.json ./
RUN npm ci
COPY app/ ./
RUN npm run build

FROM node:24-bookworm-slim
WORKDIR /convene/app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 DATABASE_URL=file:/convene/app/data/convene.db
COPY --from=build --chown=node:node /convene/app ./
COPY --chown=node:node references/convene_sqlite_kit/convene.db /convene/references/convene_sqlite_kit/convene.db
RUN mkdir -p data && chown node:node data
USER node
EXPOSE 3000
CMD ["node", "scripts/start-production.mjs"]
