import request from "supertest";
import { afterEach, describe, expect, test, vi } from "vitest";

import { app } from "../app";
import { auth } from "../auth";

type Session = Awaited<ReturnType<typeof auth.api.getSession>>;

const session = {
  user: {
    id: "user-1",
    name: "Ada Lovelace",
    email: "ada@example.com",
    image: "https://example.com/ada.png",
  },
} as Session;

afterEach(() => {
  vi.restoreAllMocks();
});

describe("GET /api/me", () => {
  test("answers 401 without a session", async () => {
    vi.spyOn(auth.api, "getSession").mockResolvedValue(null);

    const response = await request(app).get("/api/me");

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: "Not logged in" });
  });

  test("answers 200 with the logged-in user", async () => {
    vi.spyOn(auth.api, "getSession").mockResolvedValue(session);

    const response = await request(app).get("/api/me");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      id: "user-1",
      name: "Ada Lovelace",
      email: "ada@example.com",
      image: "https://example.com/ada.png",
    });
  });

  test("sends image null when the user has no picture", async () => {
    vi.spyOn(auth.api, "getSession").mockResolvedValue({
      user: { ...session?.user, image: undefined },
    } as Session);

    const response = await request(app).get("/api/me");

    expect(response.body.image).toBeNull();
  });

  test("answers 500 when the session lookup fails", async () => {
    vi.spyOn(auth.api, "getSession").mockRejectedValue(new Error("db down"));
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    const response = await request(app).get("/api/me");

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ error: "Internal server error" });
  });
});

describe("/api/auth", () => {
  test("is handled by Better Auth, not the 404 handler", async () => {
    const response = await request(app).get("/api/auth/ok");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ ok: true });
  });
});
