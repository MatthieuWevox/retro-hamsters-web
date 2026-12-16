FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=secret,id=npm_ca \
    if [ -s /run/secrets/npm_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/npm_ca; fi && \
    npm ci --no-audit --no-fund --strict-ssl=true
# Le contexte est limité aux entrées de compilation par .dockerignore.
COPY . .
RUN npm run build && npm prune --omit=dev --offline --no-audit --no-fund && \
    mkdir /runtime && mv package.json build dist node_modules /runtime/

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --chown=node:node --from=build /runtime/ ./
USER node
EXPOSE 5173
CMD ["node", "build/gateway/index.js"]
