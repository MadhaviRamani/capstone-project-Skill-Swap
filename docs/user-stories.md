# Skill Swap — User Stories

Every feature of Skill Swap is written as a **user story**. Each story becomes one **GitHub issue**, and each issue is solved on its own branch with `/solve-issue <number>`.

**Deadline:** 15 January 2027

## Overview

| #   | Story                                        | Priority | Status           | Issue                                                                         |
| --- | -------------------------------------------- | -------- | ---------------- | ----------------------------------------------------------------------------- |
| 0   | Project setup                                | MVP      | ✅ Done          | —                                                                             |
| 1   | Setup: Tooling and CLAUDE.md                 | Setup    | ✅ Done          | [#1](https://github.com/MadhaviRamani/capstone-project-Skill-Swap/issues/1)   |
| 2   | Setup: CI pipeline                           | Setup    | ✅ Done          | [#2](https://github.com/MadhaviRamani/capstone-project-Skill-Swap/issues/2)   |
| 3   | Setup: SonarQube Cloud and branch protection | Setup    | ✅ Done          | [#3](https://github.com/MadhaviRamani/capstone-project-Skill-Swap/issues/3)   |
| 4   | Sign up and log in                           | MVP      | ✅ Done          | [#7](https://github.com/MadhaviRamani/capstone-project-Skill-Swap/issues/7)   |
| 5   | Create and edit my profile                   | MVP      | ✅ Done          | [#8](https://github.com/MadhaviRamani/capstone-project-Skill-Swap/issues/8)   |
| 6   | Add skills I offer and want                  | MVP      | ✅ Done          | [#9](https://github.com/MadhaviRamani/capstone-project-Skill-Swap/issues/9)   |
| 7   | Browse and search skills                     | MVP      | ✅ Done          | [#10](https://github.com/MadhaviRamani/capstone-project-Skill-Swap/issues/10) |
| 8   | See another user's profile                   | MVP      | ✅ Done          | [#11](https://github.com/MadhaviRamani/capstone-project-Skill-Swap/issues/11) |
| 9   | Send a swap request                          | MVP      | ✅ Done          | [#12](https://github.com/MadhaviRamani/capstone-project-Skill-Swap/issues/12) |
| 10  | Accept or decline a swap request             | MVP      | ✅ Done          | [#13](https://github.com/MadhaviRamani/capstone-project-Skill-Swap/issues/13) |
| 11  | See my swaps                                 | MVP      | ✅ Done          | [#14](https://github.com/MadhaviRamani/capstone-project-Skill-Swap/issues/14) |
| 12  | Online or in person                          | Nice     | ✅ Done          | [#30](https://github.com/MadhaviRamani/capstone-project-Skill-Swap/issues/30) |
| 13  | Book a session for a swap                    | Nice     | ✅ Done          | [#31](https://github.com/MadhaviRamani/capstone-project-Skill-Swap/issues/31) |
| 14  | Active / not active                          | Nice     | 🎫 Issue created | [#33](https://github.com/MadhaviRamani/capstone-project-Skill-Swap/issues/33) |
| 15  | My swap partners on Home                     | Nice     | ✅ Done          | [#35](https://github.com/MadhaviRamani/capstone-project-Skill-Swap/issues/35) |
| 16  | Chat with a swap partner                     | Nice     | 🎫 Issue created | [#36](https://github.com/MadhaviRamani/capstone-project-Skill-Swap/issues/36) |
| 17  | Progress per swap                            | Nice     | 🎫 Issue created | [#38](https://github.com/MadhaviRamani/capstone-project-Skill-Swap/issues/38) |
| 18  | Friend and best friend                       | Nice     | 🎫 Issue created | [#40](https://github.com/MadhaviRamani/capstone-project-Skill-Swap/issues/40) |

The story number is not the GitHub issue number: the **Issue** column links each story to its issue. Use the issue number with `/solve-issue`.

**Priority:** `Setup` = do first · `MVP` = must be done by the deadline · `Nice` = only if there is time left
**Status:** 📝 Draft → 🎫 Issue created → 🚧 In progress → ✅ Done

> The stories below are a first draft. Change, add or remove them before they become issues.

---

## Template

Copy this for every new story.

```markdown
## <number>: <Title>

**As a** <type of user>
**I want to** <do something>
**so that** <reason / benefit>.

### Acceptance Criteria

- [ ] **API:** ...
- [ ] **UI:** ...
- [ ] ...

### Tasks

- [ ] ...

**Depends on:** #...
```

---

## 0: Project setup ✅

**As a** developer
**I want to** have a running backend and frontend connected to MongoDB
**so that** I can start building features.

### Acceptance Criteria

- [x] `backend/` (Express 5 + mongoose) starts with `npm run dev` and connects to MongoDB.
- [x] `frontend/` (Vite + React) starts with `npm run dev`.
- [x] `GET /api/health` answers `{ "status": "ok" }` and the frontend shows it.

---

## 1–3: Setup stories ✅

The full text with all acceptance criteria is in the GitHub issues.

- **[#1 Setup: Tooling and CLAUDE.md](https://github.com/MadhaviRamani/capstone-project-Skill-Swap/issues/1)**: Vitest, coverage, ESLint in backend and frontend, Prettier in the root, one merged `CLAUDE.md` (Stack, Commands, Conventions, Off limits).
- **[#2 Setup: CI pipeline](https://github.com/MadhaviRamani/capstone-project-Skill-Swap/issues/2)**: `.github/workflows/ci.yml` checks backend and frontend on every pull request and push to `main`.
- **[#3 Setup: SonarQube Cloud and branch protection](https://github.com/MadhaviRamani/capstone-project-Skill-Swap/issues/3)**: quality gate and coverage of both parts on every pull request, `main` protected.

---

## 4: Sign up and log in ✅

**As a** visitor
**I want to** create an account and log in
**so that** I can have my own profile and swap skills.

### Acceptance Criteria

- [x] **UI:** a "Log in" button is shown when I am not logged in.
- [x] **UI:** after logging in, I see my name and a "Log out" button.
- [x] **API:** routes that change data answer 401 `{ "error": "Not logged in" }` without a session.
- [x] After a page reload, I am still logged in.

### Tasks

- [x] Decide the login method (e.g. GitHub login with Better Auth, like in the ToDo project).
- [x] Secrets go into `backend/.env`, placeholders into `backend/.env.example`.

---

## 5: Create and edit my profile ✅

**As a** logged-in user
**I want to** fill in my profile (name, bio, location)
**so that** others know who I am.

### Acceptance Criteria

- [x] **API:** `GET /api/profile/me` answers 200 with my profile.
- [x] **API:** `PUT /api/profile/me` saves name, bio and location; an empty name answers 400.
- [x] **UI:** a profile page with a form to edit these fields.
- [x] The changes are still there after a reload.

**Depends on:** #4

---

## 6: Add skills I offer and want ✅

**As a** logged-in user
**I want to** add skills I can teach and skills I want to learn
**so that** I can find good swap partners.

### Acceptance Criteria

- [x] **API:** I can add and remove skills in two lists: "offered" and "wanted".
- [x] **API:** an empty skill name answers 400.
- [x] **UI:** my profile shows both lists, with a form to add a skill and a button to remove one.
- [x] A skill cannot be added twice to the same list.

**Depends on:** #5

---

## 7: Browse and search skills ✅

**As a** user
**I want to** see other people and search them by skill
**so that** I find someone who can teach me what I want.

### Acceptance Criteria

- [x] **API:** `GET /api/users` lists users with their offered and wanted skills.
- [x] **API:** `GET /api/users?skill=guitar` returns only users who offer that skill (case-insensitive).
- [x] **UI:** a list of user cards with name and skills, and a search field.
- [x] **UI:** loading, error and "no results" states are shown.

**Depends on:** #6

---

## 8: See another user's profile ✅

**As a** user
**I want to** open someone's profile
**so that** I can decide if I want to swap with them.

### Acceptance Criteria

- [x] **API:** `GET /api/users/:id` answers 200 with the profile, 404 for an unknown id.
- [x] **UI:** clicking a user card opens their profile with bio, location and skills.

**Depends on:** #7

---

## 9: Send a swap request ✅

**As a** logged-in user
**I want to** send someone a swap request ("I teach you X, you teach me Y")
**so that** we can start learning from each other.

### Acceptance Criteria

- [x] **API:** `POST /api/swaps` creates a request with status `pending`; I cannot send one to myself (400).
- [x] **API:** the offered skill must be one of mine, the wanted skill one of theirs (400 otherwise).
- [x] **UI:** a "Request swap" button on a profile opens a form to choose both skills and add a message.

**Depends on:** #8

---

## 10: Accept or decline a swap request ✅

**As a** logged-in user
**I want to** accept or decline requests I received
**so that** I decide who I swap with.

### Acceptance Criteria

- [x] **API:** `PUT /api/swaps/:id` sets the status to `accepted` or `declined`.
- [x] **API:** only the receiver can do this (403 otherwise); an unknown id answers 404.
- [x] **UI:** received requests show "Accept" and "Decline" buttons.

**Depends on:** #9

---

## 11: See my swaps ✅

**As a** logged-in user
**I want to** see all my sent and received swaps with their status
**so that** I keep track of my learning.

### Acceptance Criteria

- [x] **API:** `GET /api/swaps` lists my sent and received swaps.
- [x] **UI:** a "My swaps" page with the sections "Received", "Sent" and "Accepted".
- [x] **UI:** each swap shows the other person, both skills and the status.

**Depends on:** #10

---

## 12: Online or in person ✅

**As a** user
**I want to** say whether I swap online, in person or both
**so that** others know how we can meet.

### Acceptance Criteria

- [x] **API:** the profile gets `meetingMode`: `online`, `in-person` or `both` (default `both`). `PUT /api/profile/me` can change it; any other value answers 400.
- [x] **API:** `GET /api/users?mode=online` (or `in-person`) only lists users who can meet that way (`both` counts for either).
- [x] **UI:** "My profile" has a choice "Online / In person / Both".
- [x] **UI:** user cards and profiles show 💻 Online and/or 🤝 In person; Browse has a filter for it.

**Depends on:** #5, #7

---

## 13: Book a session for a swap ✅

**As a** user with an accepted swap
**I want to** book a session with date, time and a place or video link
**so that** we actually meet.

### Acceptance Criteria

- [x] **API:** `POST /api/swaps/:id/sessions`: either person of an accepted swap proposes a session with a future date and time and a type: `online` with a meeting link (`https://`, e.g. Zoom or Google Meet) or `in-person` with a place.
- [x] **API:** `PUT /api/swaps/:id/sessions/:sessionId`: the other person confirms or declines a proposed session.
- [x] **UI:** each accepted swap in "My swaps" has "Book a session" with date and time, Online / In person, and the link or place.
- [x] **UI:** sessions show under their swap with their status; a confirmed online session has a "Join meeting" link.

**Hint:** meeting links are pasted by the user. No Zoom or Google API, no new secrets or dependencies.

**Depends on:** #10, #11

---

## 14: Active / not active

**As a** user
**I want to** see whether other people are active right now
**so that** I know who might answer quickly.

### Acceptance Criteria

- [ ] **API:** `POST /api/profile/me/activity` (login needed) saves "last active now" and answers 204.
- [ ] **API:** `GET /api/users` and `GET /api/users/:id` get `active: true/false`: true when the last activity was less than 10 minutes ago. The exact time is not shared.
- [ ] **UI:** while logged in, the app sends the activity signal on mouse, keyboard, scroll or touch, at most once a minute, and not while the tab is hidden.
- [ ] **UI:** user cards in Browse and the user profile show 🟢 Active or ⚪ Not active.

**Depends on:** #5, #8

---

## 15: My swap partners on Home ✅

**As a** logged-in user
**I want to** see the people I have an accepted swap with on my Home page
**so that** I find my learning partners quickly.

### Acceptance Criteria

- [x] **API:** `GET /api/partners` (login needed) lists everyone I share at least one accepted swap with (sent or received): `id`, `name`, `location` and the skills we swap. Each person appears once.
- [x] **UI:** logged in, Home shows "My swap partners" as cards with "View profile" ("Chat" comes with story 16).
- [x] **UI:** with no partners Home says "No swap partners yet. Accept or send a request to get started."; logged out, Home shows no partners.

**Depends on:** #10, #11

---

## 16: Chat with a swap partner

**As a** user
**I want to** send messages to my swap partners
**so that** we can plan our sessions.

### Acceptance Criteria

- [ ] **API:** `GET /api/partners/:id/messages` returns the messages between us, oldest first.
- [ ] **API:** `POST /api/partners/:id/messages` sends a message (text required, at most 1000 characters). Only between swap partners (403 otherwise).
- [ ] **UI:** "Chat" opens a chat view with the messages (mine on the right, theirs on the left), a text field and "Send"; an empty chat says "No messages yet. Say hello!".
- [ ] **UI:** new messages appear on their own every few seconds.

**Hint:** load new messages every 5 seconds with SWR's `refreshInterval`. No live connection, no new dependencies.

**Depends on:** #15

---

## 17: Progress per swap

**As a** user with an accepted swap
**I want to** track how many sessions we have done and mark the swap as completed
**so that** we see how far we've come.

### Acceptance Criteria

- [ ] **API:** a swap gets `sessionsGoal` (default 5) and `sessionsDone` (default 0). `PUT /api/swaps/:id/progress` changes them: only the two partners (403), only accepted swaps (409), goal 1–50 and done 0 up to the goal (400).
- [ ] **API:** `POST /api/swaps/:id/complete` marks "I'm done" for me; when both partners did, the status becomes `completed`.
- [ ] **UI:** each accepted swap in My swaps shows a progress bar "3 / 5 sessions" with "+ Session done", "−" and a way to change the goal.
- [ ] **UI:** "Mark completed" shows "Waiting for {name} to confirm" after I click it; completed swaps show "🎉 Completed" in their own "Completed" section.

**Hint:** independent of story 13: sessions are counted by hand.

**Depends on:** #11

---

## 18: Friend and best friend

**As a** user
**I want to** see how close I am with each swap partner
**so that** our progress feels rewarding.

### Acceptance Criteria

- [ ] **API:** each partner in `GET /api/partners` gets `level`: `"friend"` under 50 % progress (sessions done ÷ goal), `"best-friend"` at 50 % or more (completed = 100 %). With several swaps with the same person, the highest progress counts.
- [ ] **UI:** partner cards on Home show 🤝 Friend or 💛 Best friend.
- [ ] **UI:** accepted swaps in My swaps show the level next to the progress bar; reaching 50 % shows "🎉 {name} is now your best friend!".

**Depends on:** #15, #17

---

## Ideas for later (Nice to have)

_Add your extra feature ideas here. We sort them into MVP or Nice together._

-
