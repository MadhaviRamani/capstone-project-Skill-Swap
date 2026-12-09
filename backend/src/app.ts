import { toNodeHandler } from "better-auth/node";
import cors from "cors";
import express from "express";

import { auth } from "./auth";
import { errorHandler, notFound } from "./middleware/errors";
import { meRouter } from "./routes/me";
import { partnersRouter } from "./routes/partners";
import { profileRouter } from "./routes/profile";
import { swapsRouter } from "./routes/swaps";
import { usersRouter } from "./routes/users";

export const app = express();

// Do not tell clients which framework runs the server (the "X-Powered-By: Express" header).
app.disable("x-powered-by");

// The React app runs on another origin (http://localhost:5173), so the browser needs CORS headers.
// `credentials: true` lets the browser send the session cookie.
app.use(
  cors({
    origin: process.env.CORS_ORIGIN ?? "http://localhost:5173",
    credentials: true,
  })
);

// Better Auth (login with GitHub, sessions). Before express.json(): it reads the body itself.
app.all("/api/auth/*splat", toNodeHandler(auth));

app.use(express.json());

app.get("/api/health", (_request, response) => {
  response.json({ status: "ok" });
});

// Feature routers (users, skills, swaps, ...) get mounted here.
app.use("/api/me", meRouter);
app.use("/api/profile", profileRouter);
app.use("/api/users", usersRouter);
app.use("/api/swaps", swapsRouter);
app.use("/api/partners", partnersRouter);

// Always last: the 404 handler, then the error handler.
app.use(notFound);
app.use(errorHandler);
