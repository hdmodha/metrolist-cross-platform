# Build stage: every dependency from the committed lockfile
FROM node:22-alpine AS build

WORKDIR /app

COPY package.json package-lock.json ./
# The local Capacitor plugin is a `file:` devDependency: npm links it, so its package.json must exist
COPY native/capacitor-background-playback/package.json native/capacitor-background-playback/
# Electron is a devDependency (desktop app); the server image does not need its binary
ENV ELECTRON_SKIP_BINARY_DOWNLOAD=1
RUN npm ci --legacy-peer-deps

COPY . .
RUN npm run build

# Runtime stage: only the built frontend and the bundled server (no node_modules, no source), not as root
FROM node:22-alpine

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

COPY --from=build /app/dist ./dist
COPY --from=build /app/dist-server ./dist-server

USER node

EXPOSE 3000

CMD ["node", "dist-server/server.mjs"]
