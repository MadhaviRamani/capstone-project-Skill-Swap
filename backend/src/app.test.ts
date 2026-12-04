import request from "supertest";
import { describe, expect, test } from "vitest";

import { app } from "./app";

// `app` does not connect to the database (index.ts does), so these tests need no MongoDB.

describe("GET /api/health", () => {
  test("answers 200 with status ok", async () => {
    const response = await request(app).get("/api/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });
});

describe("unknown routes", () => {
  test("answer 404 with the error format", async () => {
    const response = await request(app).get("/api/does-not-exist");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: "Not found" });
  });
});
