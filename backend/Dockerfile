FROM node:22-alpine AS manifests
WORKDIR /app
COPY package.json package-lock.json ./
COPY frontend/package.json ./frontend/
COPY backend/package.json ./backend/

FROM manifests AS builder
RUN --mount=type=cache,target=/root/.npm npm ci
COPY backend/tsconfig.json ./backend/
COPY backend/src ./backend/src
RUN npm run build --workspace backend
COPY preview.png ./
COPY frontend/ ./frontend/
# Bump this argument when changing the public legal configuration.
ARG LEGAL_CONFIG_REV=1
RUN --mount=type=secret,id=frontend_env,required=true,target=/app/frontend/.env npm run build --workspace frontend

FROM manifests AS production-deps
RUN --mount=type=cache,target=/root/.npm npm ci --workspace backend --omit=dev --omit=optional --ignore-scripts
RUN test ! -d node_modules/typescript && test ! -d node_modules/tsx && test ! -d node_modules/esbuild

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV FRONTEND_DIST_PATH=/app/frontend-dist
COPY --from=production-deps /app/node_modules ./node_modules
COPY --from=production-deps /app/backend ./backend
COPY --from=builder /app/backend/dist ./backend/dist
COPY --from=builder /app/frontend/dist ./frontend-dist
RUN mkdir -m 700 /app/data && chown node:node /app/data
USER node
WORKDIR /app/backend
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.PORT||4000)+'/health',{signal:AbortSignal.timeout(3000)}).then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "dist/server.js"]
