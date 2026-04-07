FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
COPY prisma ./prisma/

RUN npm ci

# ARG para prisma generate en build time sin DB real
ARG DATABASE_URL=postgresql://dummy:dummy@localhost:5432/dummy
ENV DATABASE_URL=$DATABASE_URL

RUN npx prisma generate

COPY . .

RUN npm run build

RUN npm prune --production

EXPOSE 20000

CMD ["sh", "-c", "\
  if [ \"$ENABLE_DATABASE\" = \"1\" ] && [ -n \"$DATABASE_URL\" ]; then \
    echo 'Running Prisma migrations...'; \
    npx prisma migrate deploy; \
  else \
    echo 'ENABLE_DATABASE != 1 or DATABASE_URL not set — skipping migrations.'; \
  fi; \
  node dist/index.js \
"]