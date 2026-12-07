import { Router } from "express";

import { requireAuth, type SessionUser } from "../middleware/requireAuth";

export const meRouter = Router();

/** GET /api/me: the logged-in user. */
meRouter.get("/", requireAuth, (_request, response) => {
  const user = response.locals.user as SessionUser;
  response.json({
    id: user.id,
    name: user.name,
    email: user.email,
    image: user.image ?? null,
  });
});
