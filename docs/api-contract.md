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

## Profile

All profile routes need a login: without a session they answer 401 `{ "error": "Not logged in" }`.

| Method and path       | Body                                                                          | Success                                                                       | Errors               |
| --------------------- | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | -------------------- |
| `GET /api/profile/me` |                                                                               | 200 `{ "id", "name", "bio", "location", "offered", "wanted", "meetingMode" }` | 401                  |
| `PUT /api/profile/me` | `{ "name": "...", "bio": "...", "location": "...", "meetingMode": "online" }` | 200 the saved profile (same shape as GET)                                     | 400 (see below), 401 |

- `GET` creates the profile the first time, with the login name (GitHub) as `name` (`"New user"` if that is empty), and `bio` and `location` as `""`.
- `PUT` replaces name, bio and location. Text is trimmed. `bio` and `location` are optional and default to `""`.
- `meetingMode` says how I can swap: `"online"`, `"in-person"` or `"both"` (default `"both"`, also for profiles saved before the field existed). It is optional in `PUT`: without it, the saved value stays.
- 400 errors: `"Name is required"` (missing, not text or empty), `"Bio and location must be text"`, `"Name must be at most 100 characters"`, `"Bio must be at most 500 characters"`, `"Location must be at most 100 characters"`, `"Meeting mode must be online, in-person or both"`.
- `offered` and `wanted` are lists of skill names (text), `[]` for a new profile. `PUT` does not change them.

### Skills

`:list` is `offered` (skills I can teach) or `wanted` (skills I want to learn). Any other value answers 404 `{ "error": "Not found" }`.

| Method and path                             | Body                   | Success                      | Errors                                   |
| ------------------------------------------- | ---------------------- | ---------------------------- | ---------------------------------------- |
| `POST /api/profile/me/skills/:list`         | `{ "name": "Guitar" }` | 201 my profile (same as GET) | 400 (see below), 401, 404, 409 duplicate |
| `DELETE /api/profile/me/skills/:list/:name` |                        | 200 my profile (same as GET) | 401, 404                                 |

- The name is trimmed. Names are compared without case: `"guitar"` is the same skill as `"Guitar"`.
- 400 errors: `"Skill name is required"` (missing, not text or empty), `"Skill name must be at most 50 characters"`.
- 409 `{ "error": "Skill already in this list" }` when the list already has the skill. The same skill may be in both lists.
- `DELETE`: `:name` is URL-encoded (`C%2B%2B` for `C++`). A skill that is not in the list changes nothing and still answers 200.

## Users

Public: no login needed.

| Method and path                | Body | Success                                                                         | Errors                                                |
| ------------------------------ | ---- | ------------------------------------------------------------------------------- | ----------------------------------------------------- |
| `GET /api/users`               |      | 200 `[{ "id", "name", "bio", "location", "offered", "wanted", "meetingMode" }]` |                                                       |
| `GET /api/users?skill=<skill>` |      | 200 only the users who offer that skill (same shape)                            | 400 `{ "error": "Skill must be text" }`               |
| `GET /api/users?mode=<mode>`   |      | 200 only the users who can meet that way (same shape)                           | 400 `{ "error": "Mode must be online or in-person" }` |
| `GET /api/users/:id`           |      | 200 one user (same shape)                                                       | 404 `{ "error": "User not found" }`                   |

- Sorted by name. Each user has the same shape as `GET /api/profile/me`; `id` is the profile id.
- `skill` is trimmed and must match a whole skill in `offered`, without case: `guitar` finds `"Guitar"`, not `"Guitarist"`. An empty `skill` lists everyone.
- 400 when `skill` is given more than once (`?skill=a&skill=b`).
- `mode` is `online` or `in-person`; users with `"both"` count for either. An empty `mode` lists everyone. Anything else, or `mode` given more than once, gives 400. `skill` and `mode` can be combined.
- With a session, my own profile is not in the list.
- `GET /api/users/:id`: `:id` is the `id` from the list. An unknown id gives 404 `"User not found"`; an id that is not a valid ObjectId gives 404 `"Not found"`.

## Swaps

A swap request means: "I teach you `offeredSkill`, you teach me `wantedSkill`". All swap routes need a login: without a session they answer 401 `{ "error": "Not logged in" }`.

| Method and path      | Body                                                                                             | Success                                                                                       | Errors                    |
| -------------------- | ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- | ------------------------- |
| `POST /api/swaps`    | `{ "to": "<profile id>", "offeredSkill": "Guitar", "wantedSkill": "Spanish", "message": "..." }` | 201 `{ "id", "from", "to", "offeredSkill", "wantedSkill", "message", "status", "createdAt" }` | 400 (see below), 401, 404 |
| `GET /api/swaps`     |                                                                                                  | 200 the swaps I sent or received, newest first (see below)                                    | 401                       |
| `PUT /api/swaps/:id` | `{ "status": "accepted" }` or `{ "status": "declined" }`                                         | 200 the updated swap (same shape as in the list)                                              | 400, 401, 403, 404, 409   |

- `to` is a profile id, as `GET /api/users` lists it. `from` is my profile id.
- `offeredSkill` must be one of **my** offered skills, `wantedSkill` one of **their** offered skills. Both are compared without case and saved as the profiles spell them.
- `message` is optional (default `""`), at most 500 characters. Text is trimmed.
- `status` is `"pending"` for a new request (later `"accepted"` or `"declined"`). `createdAt` is an ISO date.
- 400 errors: `"To, offered skill and wanted skill are required"`, `"Message must be text"`, `"Message must be at most 500 characters"`, `"You cannot send a swap request to yourself"`, `"Offered skill must be one of your offered skills"`, `"Wanted skill must be one of their offered skills"`.
- 404 `"User not found"` for an unknown `to`; `"Not found"` when `to` is not a valid ObjectId.

**List and answer (`GET`, `PUT`)**

- Each swap in the list has the fields of `POST` plus `"fromName"`, `"toName"` (the profile names, `"Unknown user"` if a profile is gone) and `"direction"`: `"sent"` (I am `from`) or `"received"` (I am `to`). Without a profile of my own, the list is `[]`.
- `PUT` answers a request I **received** that is still `"pending"`.
- 400 `"Status must be accepted or declined"`.
- 403 `"Only the receiver can answer this request"` (also for the sender).
- 404 `"Swap not found"` for an unknown id; `"Not found"` for an id that is not a valid ObjectId.
- 409 `"This request was already answered"` when the status is no longer `"pending"`.

### Sessions

Once a swap is accepted, either person can propose a session; the other person confirms or declines it. Sessions are part of the swap: every swap (in `POST /api/swaps`, `GET /api/swaps` and the answers below) has `"sessions"`, oldest first, `[]` when there are none.

| Method and path                          | Body                                                                                                                                           | Success                                          | Errors                  |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | ----------------------- |
| `POST /api/swaps/:id/sessions`           | `{ "startsAt": "<ISO date>", "type": "online", "link": "https://..." }` or `{ "startsAt": "<ISO date>", "type": "in-person", "place": "..." }` | 201 the updated swap (same shape as in the list) | 400, 401, 403, 404, 409 |
| `PUT /api/swaps/:id/sessions/:sessionId` | `{ "status": "confirmed" }` or `{ "status": "declined" }`                                                                                      | 200 the updated swap (same shape as in the list) | 400, 401, 403, 404, 409 |

- A session looks like `{ "id", "proposedBy", "startsAt", "type", "link", "place", "status" }`. `proposedBy` is a profile id, `startsAt` an ISO date, `type` `"online"` or `"in-person"`, `status` `"proposed"` (new), `"confirmed"` or `"declined"`.
- An online session has a `link` (an `https://` meeting link pasted from Zoom, Google Meet, …) and `place` `""`; an in-person session has a `place` and `link` `""`. The other field of the body is ignored. Text is trimmed.
- `POST` 400 errors: `"Start must be a date and time"`, `"Start must be in the future"`, `"Type must be online or in-person"`, `"Link and place must be text"`, `"Online sessions need an https:// meeting link"`, `"Link must be at most 500 characters"`, `"In-person sessions need a place"`, `"Place must be at most 100 characters"`.
- `POST` 403 `"Only the two people of this swap can book a session"`; 409 `"Sessions can only be booked for an accepted swap"`.
- `PUT` 400 `"Status must be confirmed or declined"`; 403 `"Only the two people of this swap can answer a session"` and `"Only the other person can answer this session"` (for the person who proposed it); 404 `"Session not found"`; 409 `"This session was already answered"` when the status is no longer `"proposed"`.
- Both: 404 `"Swap not found"` for an unknown swap id; `"Not found"` for a swap id that is not a valid ObjectId.

## Partners

My swap partners: everyone I share at least one **accepted** swap with. Needs a login: without a session it answers 401 `{ "error": "Not logged in" }`.

| Method and path     | Body | Success                                                                                     | Errors |
| ------------------- | ---- | ------------------------------------------------------------------------------------------- | ------ |
| `GET /api/partners` |      | 200 `[{ "id", "name", "location", "swaps": [{ "id", "theyTeach", "iTeach" }] }]`, see below | 401    |

- `id` is the partner's profile id (as in `GET /api/users/:id`); each partner appears once, sorted by name.
- `swaps` are our accepted swaps, sent or received, from my point of view: `id` is the swap id, `theyTeach` what the partner teaches me, `iTeach` what I teach them.
- Partners whose profile is gone are left out. Without a profile of my own or without accepted swaps, the list is `[]`.

_New endpoints (…) are added here as they are built._
