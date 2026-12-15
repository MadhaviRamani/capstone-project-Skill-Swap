import { Router } from "express";

import { requireAuth, type SessionUser } from "../middleware/requireAuth";
import {
  BIO_MAX,
  LOCATION_MAX,
  MEETING_MODES,
  type MeetingMode,
  NAME_MAX,
  Profile,
  SKILL_LISTS,
  SKILL_MAX,
  type SkillList,
} from "../models/Profile";

export const profileRouter = Router();

// Every profile route needs a login.
profileRouter.use(requireAuth);

type ProfileInput = {
  name: string;
  bio: string;
  location: string;
  meetingMode?: MeetingMode;
};

function isMeetingMode(value: unknown): value is MeetingMode {
  return (MEETING_MODES as readonly unknown[]).includes(value);
}

/** Checks the body of PUT /api/profile/me. Returns the clean fields or an error message. */
function parseProfile(body: unknown): ProfileInput | { error: string } {
  const {
    name,
    bio = "",
    location = "",
    meetingMode,
  } = (body ?? {}) as Record<string, unknown>;
  if (typeof name !== "string" || name.trim() === "") {
    return { error: "Name is required" };
  }
  if (typeof bio !== "string" || typeof location !== "string") {
    return { error: "Bio and location must be text" };
  }
  if (meetingMode !== undefined && !isMeetingMode(meetingMode)) {
    return { error: "Meeting mode must be online, in-person or both" };
  }
  const input: ProfileInput = {
    name: name.trim(),
    bio: bio.trim(),
    location: location.trim(),
  };
  // Optional: without it, the saved meeting mode stays as it is.
  if (meetingMode !== undefined) {
    input.meetingMode = meetingMode;
  }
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

/** My profile. The first time, it is created with my GitHub name. */
async function findOrCreateProfile(user: SessionUser) {
  return Profile.findOneAndUpdate(
    { userId: user.id },
    {
      $setOnInsert: {
        name: user.name.trim().slice(0, NAME_MAX) || "New user",
      },
    },
    { upsert: true, returnDocument: "after" }
  );
}

/** GET /api/profile/me: my profile. */
profileRouter.get("/me", async (_request, response) => {
  const profile = await findOrCreateProfile(
    response.locals.user as SessionUser
  );
  response.json(profile);
});

/** PUT /api/profile/me: saves name, bio, location and (if given) the meeting mode. */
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

function isSkillList(list: string): list is SkillList {
  return (SKILL_LISTS as readonly string[]).includes(list);
}

/** Checks the body of POST /api/profile/me/skills/:list. Returns the clean name or an error message. */
function parseSkillName(body: unknown): { name: string } | { error: string } {
  const { name } = (body ?? {}) as Record<string, unknown>;
  if (typeof name !== "string" || name.trim() === "") {
    return { error: "Skill name is required" };
  }
  if (name.trim().length > SKILL_MAX) {
    return { error: `Skill name must be at most ${SKILL_MAX} characters` };
  }
  return { name: name.trim() };
}

/** Compares skill names without case, so "Guitar" and "guitar" are the same skill. */
function sameSkill(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}

/** POST /api/profile/me/skills/:list: adds a skill to "offered" or "wanted". */
profileRouter.post("/me/skills/:list", async (request, response) => {
  const { list } = request.params;
  if (!isSkillList(list)) {
    response.status(404).json({ error: "Not found" });
    return;
  }
  const input = parseSkillName(request.body);
  if ("error" in input) {
    response.status(400).json({ error: input.error });
    return;
  }
  const profile = await findOrCreateProfile(
    response.locals.user as SessionUser
  );
  if (profile[list].some((skill) => sameSkill(skill, input.name))) {
    response.status(409).json({ error: "Skill already in this list" });
    return;
  }
  profile[list].push(input.name);
  await profile.save();
  response.status(201).json(profile);
});

/** DELETE /api/profile/me/skills/:list/:name: removes a skill. A skill that is not in the list changes nothing. */
profileRouter.delete("/me/skills/:list/:name", async (request, response) => {
  const { list, name } = request.params;
  if (!isSkillList(list)) {
    response.status(404).json({ error: "Not found" });
    return;
  }
  const profile = await findOrCreateProfile(
    response.locals.user as SessionUser
  );
  const kept = profile[list].filter((skill) => !sameSkill(skill, name.trim()));
  if (kept.length !== profile[list].length) {
    profile.set(list, kept);
    await profile.save();
  }
  response.json(profile);
});
