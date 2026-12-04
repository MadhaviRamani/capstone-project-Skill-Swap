import cors from "cors";
import express from "express";

import { errorHandler, notFound } from "./middleware/errors";

export const app = express();

// Do not tell clients which framework runs the server (the "X-Powered-By: Express" header).
app.disable("x-powered-by");

// The React app runs on another origin (http://localhost:5173), so the browser needs CORS headers.
app.use(cors({ origin: process.env.CORS_ORIGIN ?? "http://localhost:5173" }));
app.use(express.json());

app.get("/api/health", (_request, response) => {
  response.json({ status: "ok" });
});

// Feature routers (users, skills, swaps, ...) get mounted here.

// Always last: the 404 handler, then the error handler.
app.use(notFound);
app.use(errorHandler);
