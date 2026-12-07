# API Contract

The backend runs on `http://localhost:3001`. Base path `/api`. Only JSON.

| Method and path   | Body | Success                  | Errors                         |
| ----------------- | ---- | ------------------------ | ------------------------------ |
| `GET /api/health` |      | 200 `{ "status": "ok" }` |                                |
| any other route   |      |                          | 404 `{ "error": "Not found" }` |

- A response never contains `_id` or `__v`: ids are sent as `id` (the ObjectId as a string).
- A body that is not valid JSON gives 400. An `id` that is not a valid ObjectId gives 404.
- All errors look like `{ "error": "<message>" }`. An unexpected error gives 500 `{ "error": "Internal server error" }` without details.

## Login (Better Auth, GitHub)

The session lives in an httpOnly cookie that Better Auth sets. The browser sends it with every request (`credentials: "include"`).

| Method and path                 | Body                                               | Success                                          | Errors                             |
| ------------------------------- | -------------------------------------------------- | ------------------------------------------------ | ---------------------------------- |
| `POST /api/auth/sign-in/social` | `{ "provider": "github", "callbackURL": "<url>" }` | 200 `{ "url": "<GitHub login URL>", ... }`       |                                    |
| `GET /api/auth/callback/github` |                                                    | GitHub redirects here; sets the cookie, then 302 |                                    |
| `POST /api/auth/sign-out`       | `{}`                                               | 200 `{ "success": true }`, clears the cookie     |                                    |
| `GET /api/me`                   |                                                    | 200 `{ "id", "name", "email", "image" }`         | 401 `{ "error": "Not logged in" }` |

- `/api/auth/*` is handled by Better Auth; its own errors may use another format.
- `image` is the avatar URL or `null`.
- **Protected routes:** every route that changes data (POST, PATCH, PUT, DELETE outside `/api/auth`) answers 401 `{ "error": "Not logged in" }` without a valid session (middleware `requireAuth`).

_New endpoints (users, skills, swaps, …) are added here as they are built._
