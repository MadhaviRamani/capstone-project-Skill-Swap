import { fromNodeHeaders } from "better-auth/node";
import { Router } from "express";

import { auth } from "../auth";
import { Profile } from "../models/Profile";

export const usersRouter = Router();

/** Compares text without case: "guitar" matches "Guitar". Also sorts names without case. */
const IGNORE_CASE = { locale: "en", strength: 2 };

/** The meeting modes `?mode=` can filter by. */
const MODE_FILTERS = ["online", "in-person"];

/**
 * GET /api/users: all users with their skills, sorted by name. Public.
 * `?skill=guitar` keeps only users who offer that skill.
 * `?mode=online` (or `in-person`) keeps only users who can meet that way; "both" counts for either.
 * A logged-in user does not see their own card.
 */
usersRouter.get("/", async (request, response) => {
  const { skill = "", mode = "" } = request.query;
  if (typeof skill !== "string") {
    response.status(400).json({ error: "Skill must be text" });
    return;
  }
  if (
    typeof mode !== "string" ||
    (mode !== "" && !MODE_FILTERS.includes(mode))
  ) {
    response.status(400).json({ error: "Mode must be online or in-person" });
    return;
  }

  const filter: Record<string, unknown> = {};
  const search = skill.trim();
  if (search !== "") {
    filter.offered = search;
  }
  if (mode !== "") {
    // null also finds profiles saved before meetingMode existed: they count as "both".
    filter.meetingMode = { $in: [mode, "both", null] };
  }
  const session = await auth.api.getSession({
    headers: fromNodeHeaders(request.headers),
  });
  if (session) {
    filter.userId = { $ne: session.user.id };
  }

  const users = await Profile.find(filter, null, {
    collation: IGNORE_CASE,
    sort: { name: 1 },
  });
  response.json(users);
});

/** GET /api/users/:id: one user's profile. Public. An id that is not an ObjectId gives 404 in the error handler. */
usersRouter.get("/:id", async (request, response) => {
  const user = await Profile.findById(request.params.id);
  if (!user) {
    response.status(404).json({ error: "User not found" });
    return;
  }
  response.json(user);
});
