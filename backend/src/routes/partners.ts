import { Router } from "express";

import { requireAuth, type SessionUser } from "../middleware/requireAuth";
import { Profile } from "../models/Profile";
import { Swap } from "../models/Swap";

export const partnersRouter = Router();

// Every partner route needs a login.
partnersRouter.use(requireAuth);

/** One accepted swap with a partner, from my point of view. */
type PartnerSwap = { id: string; theyTeach: string; iTeach: string };

type Partner = {
  id: string;
  name: string;
  location: string;
  swaps: PartnerSwap[];
};

/**
 * GET /api/partners: everyone I share at least one accepted swap with (sent
 * or received), once per person, sorted by name.
 */
partnersRouter.get("/", async (_request, response) => {
  const user = response.locals.user as SessionUser;
  const me = await Profile.findOne({ userId: user.id });
  if (!me) {
    response.json([]);
    return;
  }
  const myId = String(me._id);

  const swaps = await Swap.find({
    status: "accepted",
    $or: [{ from: me._id }, { to: me._id }],
  });

  // The other person's profile id, and the swap as I see it.
  const swapsByPartner = new Map<string, PartnerSwap[]>();
  for (const swap of swaps) {
    const sent = String(swap.from) === myId;
    const partnerId = String(sent ? swap.to : swap.from);
    const list = swapsByPartner.get(partnerId) ?? [];
    list.push({
      id: String(swap._id),
      theyTeach: sent ? swap.wantedSkill : swap.offeredSkill,
      iTeach: sent ? swap.offeredSkill : swap.wantedSkill,
    });
    swapsByPartner.set(partnerId, list);
  }

  // Partners whose profile is gone are left out.
  const profiles = await Profile.find(
    { _id: { $in: [...swapsByPartner.keys()] } },
    null,
    { collation: { locale: "en", strength: 2 }, sort: { name: 1 } }
  );
  const partners: Partner[] = profiles.map((profile) => ({
    id: String(profile._id),
    name: profile.name,
    location: profile.location,
    swaps: swapsByPartner.get(String(profile._id)) ?? [],
  }));
  response.json(partners);
});
