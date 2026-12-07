# Skill Swap

A full-stack platform where people trade skills ("I teach you guitar, you teach me Spanish"): an Express 5 API with MongoDB in `backend/`, a React app in `frontend/`. Capstone project, final deadline **2027-01-15**.

Work is driven by GitHub issues (one user story each, overview in `docs/user-stories.md`). Each issue's acceptance criteria and hints are the spec. Solve issues with `/solve-issue <number>` (`.claude/skills/solve-issue/SKILL.md`).

## Stack

- **Backend:** Node.js 22, ES modules, TypeScript (`strict`), Express 5, mongoose, `cors`. Run with `tsx`, no build step.
- **Frontend:** Vite 5, React 19, TypeScript (`strict`), SWR for loading data. Plain CSS in `src/styles.css`.
- **Tests:** Vitest 2 in both parts.
  - Backend: Supertest against `app` from `src/app.ts`, config in `backend/vitest.config.ts`.
  - Frontend: React Testing Library + jsdom, config in the `test` block of `frontend/vite.config.ts`, setup file `src/setupTests.ts`.
  - Globals are off: import `test`, `expect`, `vi`, … from `vitest`.
- **Lint:** ESLint 9 flat config (`eslint.config.js` in each part): `@eslint/js`, `typescript-eslint` and `eslint-plugin-sonarjs`.
- **Format:** Prettier in the root (`.prettierrc.json`: double quotes, semicolons, `trailingComma: "es5"`).

## Commands

Backend (`cd backend`):

- `npm run dev`: API on <http://localhost:3001>
- `npm run typecheck`: type check
- `npm run test:run`: run all tests once; `npm run test:run -- src/app.test.ts` runs one file, add `-t "name"` for one test
- `npm run coverage`: tests with coverage, writes `backend/coverage/lcov.info`
- `npm run lint`: ESLint

Frontend (`cd frontend`):

- `npm run dev`: app on <http://localhost:5173> (forwards `/api` to the backend)
- `npm run check`: type check
- `npm run build`: type check and production build
- `npm run test:run`: run all tests once (same options as the backend)
- `npm run coverage`: tests with coverage, writes `frontend/coverage/lcov.info`
- `npm run lint`: ESLint

Root:

- `npm run format` / `npm run format:check`: write / check Prettier formatting for the whole repo

`npm run dev` never finishes. **Ask the user to start it**, or start it in the background.
Before saying a task is done, run the checks of the part you changed: type check, lint, tests (and `build` for the frontend), plus `format:check` in the root.

## Conventions

Backend:

- `src/app.ts` builds the app (CORS, JSON, routes, error handlers) and does **not** connect to the database, so tests can import it. `src/index.ts` connects to MongoDB and listens.
- One router per feature in `src/routes/`, mongoose schemas in `src/models/`, the 404 and error handlers in `src/middleware/errors.ts`.
- Routes call the mongoose models directly. No extra layers.
- Responses use `id` (never `_id` or `__v`). All errors look like `{ "error": "..." }`.
- CORS allows the origin in `CORS_ORIGIN`, defaulting to `http://localhost:5173`. Never use `*`.
- Name request parameters `request` and `response`. Unused parameters start with `_`.

Frontend:

- `src/api.ts` holds **all** calls to the API. Components never call `fetch`.
- Load data with SWR. Show loading and error states.
- Type all props, state and fetched data.
- Keep the Vitest config in `vite.config.ts`. Do not add a `vitest.config.ts` (it would override it). Patterns cover `.ts` and `.tsx`: `src/**/*.{ts,tsx}`.
- Tests that render a component that loads data stub `fetch` with `vi.stubGlobal`; no test needs a running backend.

Both:

- `docs/api-contract.md` is the contract. If you change the API, change the contract in the same step.
- Use async/await. No `any`.
- Tests sit next to the file they test (`app.test.ts`, `App.test.tsx`).
- One feature branch and one PR per issue. Merge only when the checks are green.

## Off limits

- Never run `npm test` / `npm run test`: it starts Vitest in watch mode and never exits. Use `npm run test:run`.
- Never change a test just to make it pass.
- Never lower a coverage threshold or disable a lint rule or check to make it green.
- **Never read, print, log or commit `backend/.env`.** It holds the connection string. `.env.example` has placeholders only. Never ask for a secret.
- Do not add dependencies without asking.
- Only do what the current issue asks for: no extra features, refactors or files beyond its scope.
