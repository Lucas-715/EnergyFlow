FROM node:24-bookworm-slim AS build
WORKDIR /app
RUN npm install -g pnpm@10.34.11
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml tsconfig*.json ./
COPY apps apps
COPY packages packages
COPY infra/migrations infra/migrations
RUN pnpm install --frozen-lockfile && pnpm build && pnpm prune --prod
FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/apps/web/dist apps/web/dist
COPY --from=build /app/dist/apps/bff dist/apps/bff
COPY --from=build /app/infra/migrations infra/migrations
USER node
CMD ["node","dist/apps/bff/main.js"]
