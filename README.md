# Skill Swap

Teach what you know, learn what you love. Skill Swap connects people who want to trade skills with each other.

An Express 5 API with MongoDB in `backend/`, and a React app in `frontend/`.

## Getting Started

### What you need

- Node.js 22 or newer (`node -v`)
- A MongoDB database: [MongoDB Atlas](https://www.mongodb.com/atlas) (free tier) or MongoDB installed locally

### 1. Install

```bash
cd backend && npm i
cd ../frontend && npm i
cd ..
```

### 2. Create `backend/.env`

```bash
cp backend/.env.example backend/.env
```

Open `backend/.env` and set `MONGODB_URI` to your connection string, with the database name `skill-swap`. **Never commit `backend/.env`.**

### 3. Start the backend and the frontend

Use two terminals:

```bash
# Terminal 1
cd backend
npm run dev    # http://localhost:3001
```

```bash
# Terminal 2
cd frontend
npm run dev    # http://localhost:5173
```

### 4. Open it

- The app: <http://localhost:5173>
- The API health check: <http://localhost:3001/api/health>
- The API is described in [`docs/api-contract.md`](docs/api-contract.md).

### Checks

```bash
cd backend && npm run typecheck
cd frontend && npm run check && npm run build
```
