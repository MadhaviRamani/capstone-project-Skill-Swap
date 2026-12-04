# API Contract

The backend runs on `http://localhost:3001`. Base path `/api`. Only JSON.

| Method and path   | Body | Success                  | Errors                         |
| ----------------- | ---- | ------------------------ | ------------------------------ |
| `GET /api/health` |      | 200 `{ "status": "ok" }` |                                |
| any other route   |      |                          | 404 `{ "error": "Not found" }` |

- A response never contains `_id` or `__v`: ids are sent as `id` (the ObjectId as a string).
- A body that is not valid JSON gives 400. An `id` that is not a valid ObjectId gives 404.
- All errors look like `{ "error": "<message>" }`. An unexpected error gives 500 `{ "error": "Internal server error" }` without details.

_New endpoints (users, skills, swaps, …) are added here as they are built._
