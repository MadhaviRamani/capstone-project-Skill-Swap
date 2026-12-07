import { fromNodeHeaders } from "better-auth/node";
import type { RequestHandler } from "express";

import { auth } from "../auth";

/** The logged-in user, as routes after `requireAuth` find it in `response.locals.user`. */
export type SessionUser = {
  id: string;
  name: string;
  email: string;
  image?: string | null;
};

/** Lets the request through only with a valid session cookie; otherwise answers 401. */
export const requireAuth: RequestHandler = async (request, response, next) => {
  const session = await auth.api.getSession({
    headers: fromNodeHeaders(request.headers),
  });
  if (!session) {
    response.status(401).json({ error: "Not logged in" });
    return;
  }
  response.locals.user = session.user;
  next();
};
