<p align="right">
  🇬🇧 English | <a href="readme.es.md">🇪🇸 Español</a>
</p>

# API Boilerplate (Node + Express + TypeScript + Prisma + PostgreSQL)

## 🚀 START IN 30 SECONDS (COPY & PASTE)

**Linux / macOS**

```bash
git clone https://github.com/DEIN-INGREEN/MW-TS-API-template.git
cd MW-TS-API-template
cp .env.example .env
docker compose pull
docker compose up -d
```

**Windows (PowerShell)**

```powershell
git clone https://github.com/DEIN-INGREEN/MW-TS-API-template.git
cd MW-TS-API-template
copy .env.example .env
docker compose pull
docker compose up -d
```

Then open in your browser:

- http://localhost:20000/health
- http://localhost:20000/docs

> You do **NOT** need to install Node, npm, Prisma or PostgreSQL.  
> Docker runs everything automatically.

---

## ✨ What is this project

Production-ready template to build modern REST APIs with typed validation, automatic documentation and optional PostgreSQL database.

## ✨ Features

- Node 20 + TypeScript (ESM)
- Express 5
- Prisma 7 (adapter-pg)
- PostgreSQL
- Zod validation
- Automatic Swagger / OpenAPI
- Docker ready (no local installation)
- Real healthcheck
- Works even without DB (memory mode)

---

## 🧠 How it works internally

The project starts two containers:

- `app` → compiled API
- `postgres` → database

The team only runs `docker compose`. Nothing else.

---

## 📁 Structure

```
src/
 ├─ api/       routes
 ├─ core/      config and db
 ├─ models/    zod schemas
 ├─ services/  business logic
 └─ index.ts   bootstrap
```

---

## 💻 Local development (optional)

Only if you want to develop inside the project:

```bash
npm install
npm run dev
```

---

## 🧪 Useful endpoints

| Endpoint  | Description    |
|-----------|----------------|
| `/health` | service status |
| `/docs`   | swagger UI     |

---

## 🐳 Team workflow

**You (dev):**

```bash
git push
# → GitHub builds image automatically
```

**Team:**

```bash
git pull
docker compose pull
docker compose up -d
```

> Never run the image alone using `docker run`.  
> Always use `docker compose`.

---

## ⚠️ Common issues

**Port already in use**  
Change `API_PORT` in `.env`

**DB disabled**  
Set `ENABLE_DATABASE=1` in `.env`

---

This repo is designed so anyone can run the API in under 1 minute. Thanks.