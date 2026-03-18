FROM node:20-alpine

WORKDIR /app

# Copy package files and prisma schema first to leverage Docker layer cache
COPY package*.json ./
COPY prisma ./prisma/

# Install all dependencies (dev deps needed for build)
RUN npm ci

# Generate Prisma Client
RUN npx prisma generate

# Copy source code
COPY . .

# Build TypeScript
RUN npm run build

# Remove dev dependencies to reduce image size
RUN npm prune --production

EXPOSE 20000

# Run migrations (only when DB is enabled) then start the API
CMD ["sh", "-c", "\
  if [ \"$ENABLE_DATABASE\" = \"1\" ] && [ -n \"$DATABASE_URL\" ]; then \
    echo 'Running Prisma migrations...'; \
    npx prisma migrate deploy; \
  else \
    echo 'ENABLE_DATABASE != 1 or DATABASE_URL not set — skipping migrations.'; \
  fi; \
  node dist/index.js \
"]