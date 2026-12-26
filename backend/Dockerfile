FROM node:24-slim@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202

ENV NODE_ENV=production
WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --chown=node:node src ./src
COPY --chown=node:node db ./db

# Pasta de uploads com dono "node" para o volume montado herdar a permissão
# quando ainda não existir no host.
RUN mkdir -p /app/uploads && chown node:node /app/uploads

USER node

EXPOSE 3050

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3050) + '/ping').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

# Aplica as migrations pendentes antes de subir; se uma falhar, a API não sobe.
CMD ["sh", "-c", "node src/database/migrate.js && exec node src/server.js"]
