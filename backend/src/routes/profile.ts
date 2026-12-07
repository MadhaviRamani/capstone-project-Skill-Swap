import { Router } from "express";

import { requireAuth, type SessionUser } from "../middleware/requireAuth";
import { BIO_MAX, LOCATION_MAX, NAME_MAX, Profile } from "../models/Profile";

export const profileRouter = Router();

// Every profile route needs a login.
profileRouter.use(requireAuth);

type ProfileInput = { name: string; bio: string; location: string };

/** Checks the body of PUT /api/profile/me. Returns the clean fields or an error message. */
function parseProfile(body: unknown): ProfileInput | { error: string } {
  const {
    name,
    bio = "",
    location = "",
  } = (body ?? {}) as Record<string, unknown>;
  if (typeof name !== "string" || name.trim() === "") {
    return { error: "Name is required" };
  }
  if (typeof bio !== "string" || typeof location !== "string") {
    return { error: "Bio and location must be text" };
  }
  const input = {
    name: name.trim(),
    bio: bio.trim(),
    location: location.trim(),
  };
  if (input.name.length > NAME_MAX) {
    return { error: `Name must be at most ${NAME_MAX} characters` };
  }
  if (input.bio.length > BIO_MAX) {
    return { error: `Bio must be at most ${BIO_MAX} characters` };
  }
  if (input.location.length > LOCATION_MAX) {
    return { error: `Location must be at most ${LOCATION_MAX} characters` };
  }
  return input;
}

/** GET /api/profile/me: my profile. The first time, it is created with my GitHub name. */
profileRouter.get("/me", async (_request, response) => {
  const user = response.locals.user as SessionUser;
  const profile = await Profile.findOneAndUpdate(
    { userId: user.id },
    {
      $setOnInsert: {
        name: user.name.trim().slice(0, NAME_MAX) || "New user",
      },
    },
    { upsert: true, returnDocument: "after" }
  );
  response.json(profile);
});

/** PUT /api/profile/me: saves name, bio and location. */
profileRouter.put("/me", async (request, response) => {
  const user = response.locals.user as SessionUser;
  const input = parseProfile(request.body);
  if ("error" in input) {
    response.status(400).json({ error: input.error });
    return;
  }
  const profile = await Profile.findOneAndUpdate({ userId: user.id }, input, {
    upsert: true,
    returnDocument: "after",
    runValidators: true,
  });
  response.json(profile);
});
