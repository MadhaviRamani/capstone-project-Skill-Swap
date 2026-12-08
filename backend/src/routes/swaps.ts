import { Router } from "express";

import { requireAuth, type SessionUser } from "../middleware/requireAuth";
import { Profile } from "../models/Profile";
import { MESSAGE_MAX, Swap } from "../models/Swap";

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
