import { Router } from "express";

import { requireAuth, type SessionUser } from "../middleware/requireAuth";
import { Profile } from "../models/Profile";
import {
  LINK_MAX,
  MESSAGE_MAX,
  PLACE_MAX,
  SESSION_TYPES,
  Swap,
  type SessionType,
} from "../models/Swap";

export const swapsRouter = Router();

// Every swap route needs a login.
swapsRouter.use(requireAuth);

type SwapInput = {
  to: string;
  offeredSkill: string;
  wantedSkill: string;
  message: string;
};

/** Checks the body of POST /api/swaps. Returns the clean fields or an error message. */
function parseSwap(body: unknown): SwapInput | { error: string } {
  const {
    to,
    offeredSkill,
    wantedSkill,
    message = "",
  } = (body ?? {}) as Record<string, unknown>;
  const required = [to, offeredSkill, wantedSkill];
  if (!required.every((value) => typeof value === "string" && value.trim())) {
    return { error: "To, offered skill and wanted skill are required" };
  }
  if (typeof message !== "string") {
    return { error: "Message must be text" };
  }
  if (message.trim().length > MESSAGE_MAX) {
    return { error: `Message must be at most ${MESSAGE_MAX} characters` };
  }
  return {
    to: (to as string).trim(),
    offeredSkill: (offeredSkill as string).trim(),
    wantedSkill: (wantedSkill as string).trim(),
    message: message.trim(),
  };
}

/** Finds `name` in `skills` without case and returns it as the list spells it. */
function findSkill(skills: string[], name: string): string | undefined {
  return skills.find((skill) => skill.toLowerCase() === name.toLowerCase());
}

/** POST /api/swaps: sends a swap request to another user. It starts as "pending". */
swapsRouter.post("/", async (request, response) => {
  const user = response.locals.user as SessionUser;
  const input = parseSwap(request.body);
  if ("error" in input) {
    response.status(400).json({ error: input.error });
    return;
  }

  // An id that is not an ObjectId throws a CastError: 404 in the error handler.
  const receiver = await Profile.findById(input.to);
  if (!receiver) {
    response.status(404).json({ error: "User not found" });
    return;
  }
  if (receiver.userId === user.id) {
    response
      .status(400)
      .json({ error: "You cannot send a swap request to yourself" });
    return;
  }

  const sender = await Profile.findOne({ userId: user.id });
  const offeredSkill = findSkill(sender?.offered ?? [], input.offeredSkill);
  if (!sender || !offeredSkill) {
    response
      .status(400)
      .json({ error: "Offered skill must be one of your offered skills" });
    return;
  }
  const wantedSkill = findSkill(receiver.offered, input.wantedSkill);
  if (!wantedSkill) {
    response
      .status(400)
      .json({ error: "Wanted skill must be one of their offered skills" });
    return;
  }

  const swap = await Swap.create({
    from: sender._id,
    to: receiver._id,
    offeredSkill,
    wantedSkill,
    message: input.message,
  });
  response.status(201).json(swap);
});

type SwapDoc = InstanceType<typeof Swap>;

/** A swap for the lists: the swap plus both names and whether I sent or received it. */
async function withNames(swaps: SwapDoc[], myProfileId: string) {
  const ids = swaps.flatMap((swap) => [swap.from, swap.to]);
  const profiles = await Profile.find({ _id: { $in: ids } }, { name: 1 });
  const names = new Map(
    profiles.map((profile) => [String(profile._id), profile.name])
  );
  const nameOf = (id: unknown) => names.get(String(id)) ?? "Unknown user";
  return swaps.map((swap) => ({
    ...(swap.toJSON() as Record<string, unknown>),
    fromName: nameOf(swap.from),
    toName: nameOf(swap.to),
    direction: String(swap.from) === myProfileId ? "sent" : "received",
  }));
}

/** GET /api/swaps: all swaps I sent or received, newest first. */
swapsRouter.get("/", async (_request, response) => {
  const user = response.locals.user as SessionUser;
  const me = await Profile.findOne({ userId: user.id });
  if (!me) {
    response.json([]);
    return;
  }
  const swaps = await Swap.find(
    { $or: [{ from: me._id }, { to: me._id }] },
    null,
    { sort: { createdAt: -1 } }
  );
  response.json(await withNames(swaps, String(me._id)));
});

const ANSWERS = ["accepted", "declined"];

/** PUT /api/swaps/:id: the receiver accepts or declines a pending request. */
swapsRouter.put("/:id", async (request, response) => {
  const user = response.locals.user as SessionUser;
  const { status } = (request.body ?? {}) as Record<string, unknown>;
  if (typeof status !== "string" || !ANSWERS.includes(status)) {
    response.status(400).json({ error: "Status must be accepted or declined" });
    return;
  }

  // An id that is not an ObjectId throws a CastError: 404 in the error handler.
  const swap = await Swap.findById(request.params.id);
  if (!swap) {
    response.status(404).json({ error: "Swap not found" });
    return;
  }
  const me = await Profile.findOne({ userId: user.id });
  if (!me || String(swap.to) !== String(me._id)) {
    response
      .status(403)
      .json({ error: "Only the receiver can answer this request" });
    return;
  }
  if (swap.status !== "pending") {
    response.status(409).json({ error: "This request was already answered" });
    return;
  }

  swap.set("status", status);
  await swap.save();
  const [answered] = await withNames([swap], String(me._id));
  response.json(answered);
});

type SessionInput = {
  startsAt: Date;
  type: SessionType;
  link: string;
  place: string;
};

/** Checks `startsAt`: a valid date and time in the future. Returns the date or an error message. */
function parseStart(startsAt: unknown): Date | { error: string } {
  const date = typeof startsAt === "string" ? new Date(startsAt) : null;
  if (!date || Number.isNaN(date.getTime())) {
    return { error: "Start must be a date and time" };
  }
  if (date.getTime() <= Date.now()) {
    return { error: "Start must be in the future" };
  }
  return date;
}

/** Checks the link of an online session: an https:// URL. Returns the link or an error message. */
function parseLink(link: string): string | { error: string } {
  if (link.length > LINK_MAX) {
    return { error: `Link must be at most ${LINK_MAX} characters` };
  }
  if (URL.parse(link)?.protocol !== "https:") {
    return { error: "Online sessions need an https:// meeting link" };
  }
  return link;
}

/** Checks the place of an in-person session. Returns the place or an error message. */
function parsePlace(place: string): string | { error: string } {
  if (place === "") {
    return { error: "In-person sessions need a place" };
  }
  if (place.length > PLACE_MAX) {
    return { error: `Place must be at most ${PLACE_MAX} characters` };
  }
  return place;
}

/** Checks the body of POST /api/swaps/:id/sessions. Returns the clean fields or an error message. */
function parseSession(body: unknown): SessionInput | { error: string } {
  const {
    startsAt,
    type,
    link = "",
    place = "",
  } = (body ?? {}) as Record<string, unknown>;
  const start = parseStart(startsAt);
  if ("error" in start) {
    return start;
  }
  if (!SESSION_TYPES.includes(type as SessionType)) {
    return { error: "Type must be online or in-person" };
  }
  if (typeof link !== "string" || typeof place !== "string") {
    return { error: "Link and place must be text" };
  }
  if (type === "online") {
    const cleanLink = parseLink(link.trim());
    return typeof cleanLink === "string"
      ? { startsAt: start, type, link: cleanLink, place: "" }
      : cleanLink;
  }
  const cleanPlace = parsePlace(place.trim());
  return typeof cleanPlace === "string"
    ? { startsAt: start, type: "in-person", link: "", place: cleanPlace }
    : cleanPlace;
}

/** True when the profile `profileId` sent or received `swap`. */
function isInSwap(swap: SwapDoc, profileId: string): boolean {
  return String(swap.from) === profileId || String(swap.to) === profileId;
}

/** POST /api/swaps/:id/sessions: either person of an accepted swap proposes a session. */
swapsRouter.post("/:id/sessions", async (request, response) => {
  const user = response.locals.user as SessionUser;
  const input = parseSession(request.body);
  if ("error" in input) {
    response.status(400).json({ error: input.error });
    return;
  }

  // An id that is not an ObjectId throws a CastError: 404 in the error handler.
  const swap = await Swap.findById(request.params.id);
  if (!swap) {
    response.status(404).json({ error: "Swap not found" });
    return;
  }
  const me = await Profile.findOne({ userId: user.id });
  if (!me || !isInSwap(swap, String(me._id))) {
    response
      .status(403)
      .json({ error: "Only the two people of this swap can book a session" });
    return;
  }
  if (swap.status !== "accepted") {
    response
      .status(409)
      .json({ error: "Sessions can only be booked for an accepted swap" });
    return;
  }

  swap.sessions.push({ ...input, proposedBy: me._id });
  await swap.save();
  const [updated] = await withNames([swap], String(me._id));
  response.status(201).json(updated);
});

const SESSION_ANSWERS = ["confirmed", "declined"];

/** PUT /api/swaps/:id/sessions/:sessionId: the other person confirms or declines a session. */
swapsRouter.put("/:id/sessions/:sessionId", async (request, response) => {
  const user = response.locals.user as SessionUser;
  const { status } = (request.body ?? {}) as Record<string, unknown>;
  if (typeof status !== "string" || !SESSION_ANSWERS.includes(status)) {
    response
      .status(400)
      .json({ error: "Status must be confirmed or declined" });
    return;
  }

  // An id that is not an ObjectId throws a CastError: 404 in the error handler.
  const swap = await Swap.findById(request.params.id);
  if (!swap) {
    response.status(404).json({ error: "Swap not found" });
    return;
  }
  const me = await Profile.findOne({ userId: user.id });
  if (!me || !isInSwap(swap, String(me._id))) {
    response
      .status(403)
      .json({ error: "Only the two people of this swap can answer a session" });
    return;
  }
  const session = swap.sessions.id(request.params.sessionId);
  if (!session) {
    response.status(404).json({ error: "Session not found" });
    return;
  }
  if (String(session.proposedBy) === String(me._id)) {
    response
      .status(403)
      .json({ error: "Only the other person can answer this session" });
    return;
  }
  if (session.status !== "proposed") {
    response.status(409).json({ error: "This session was already answered" });
    return;
  }

  session.set("status", status);
  await swap.save();
  const [updated] = await withNames([swap], String(me._id));
  response.json(updated);
});
