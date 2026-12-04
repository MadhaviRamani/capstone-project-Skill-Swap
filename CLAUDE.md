# Skill Swap

A full-stack platform where people trade skills ("I teach you guitar, you teach me Spanish"): an Express 5 API with MongoDB in `backend/`, a React app in `frontend/`. Capstone project, final deadline **2027-01-15**.

## Commands

- Backend (`backend/`): `npm run dev` starts the API on http://localhost:3001, `npm run typecheck` checks the types.
- Frontend (`frontend/`): `npm run dev` starts the app on http://localhost:5173, `npm run check` checks the types, `npm run build` builds it.
- `npm run dev` never finishes. **Ask the user to start it**, or start it in the background.
- Run the type check of the part you changed before you say a task is done.

## Stack

- Backend: Node.js 22, ES modules, TypeScript (`strict`), Express 5, mongoose, `cors`. Run with `tsx`, no build step.
- Frontend: Vite, React 19, TypeScript, SWR for loading data. Plain CSS in `src/styles.css`.
- Do not add dependencies without asking.

## Structure

- `backend/src/app.ts` builds the app (CORS, JSON, routes, error handlers), `index.ts` connects to the database and listens.
- `backend/src/routes/` has one router per feature, `models/` the mongoose schemas, `middleware/errors.ts` the 404 and error handlers.
- `frontend/src/api.ts` holds **all** calls to the API. Components never call `fetch`.
- `docs/api-contract.md` is the contract. If you change the API, change the contract in the same step.

## Rules

- The API follows `docs/api-contract.md`. Responses use `id` (not `_id`, no `__v`). Errors look like `{ "error": "..." }`.
- Routes call the mongoose models directly. No extra layers.
- **Never read, print, log or commit `backend/.env`.** It holds the connection string. `.env.example` has placeholders only.
- CORS is set up in `backend/src/app.ts`: it allows the origin in `CORS_ORIGIN`, defaulting to `http://localhost:5173`. Do not use `*`.
- Use async/await. Name request parameters `request` and `response`. No `any`.
- Work in small steps, one feature per branch.
