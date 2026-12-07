import request from "supertest";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { app } from "../app";
import { auth } from "../auth";
import { Profile } from "../models/Profile";

type Session = Awaited<ReturnType<typeof auth.api.getSession>>;

const user = { id: "user-1", name: "Ada Lovelace", email: "ada@example.com" };

/** A profile document as mongoose would return it (built without a database). */
function profileDoc(fields: { name: string; bio?: string; location?: string }) {
  return new Profile({ userId: user.id, ...fields });
}

function logIn() {
  vi.spyOn(auth.api, "getSession").mockResolvedValue({ user } as Session);
}

function mockFindOneAndUpdate(doc: ReturnType<typeof profileDoc>) {
  return vi.spyOn(Profile, "findOneAndUpdate").mockResolvedValue(doc as never);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("without a session", () => {
  beforeEach(() => {
    vi.spyOn(auth.api, "getSession").mockResolvedValue(null);
  });

  test("GET /api/profile/me answers 401", async () => {
    const response = await request(app).get("/api/profile/me");

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: "Not logged in" });
  });

  test("PUT /api/profile/me answers 401 and saves nothing", async () => {
    const update = vi.spyOn(Profile, "findOneAndUpdate");

    const response = await request(app)
      .put("/api/profile/me")
      .send({ name: "Ada" });

    expect(response.status).toBe(401);
    expect(update).not.toHaveBeenCalled();
  });
});

describe("GET /api/profile/me", () => {
  test("answers 200 with my profile", async () => {
    logIn();
    const doc = profileDoc({ name: "Ada", bio: "Math", location: "London" });
    mockFindOneAndUpdate(doc);

    const response = await request(app).get("/api/profile/me");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      id: String(doc._id),
      name: "Ada",
      bio: "Math",
      location: "London",
    });
  });

  test("creates the profile with my login name the first time", async () => {
    logIn();
    const update = mockFindOneAndUpdate(profileDoc({ name: "Ada Lovelace" }));

    const response = await request(app).get("/api/profile/me");

    expect(response.body).toMatchObject({
      name: "Ada Lovelace",
      bio: "",
      location: "",
    });
    expect(update).toHaveBeenCalledWith(
      { userId: "user-1" },
      { $setOnInsert: { name: "Ada Lovelace" } },
      expect.objectContaining({ upsert: true })
    );
  });

  test("uses 'New user' when the login name is empty", async () => {
    vi.spyOn(auth.api, "getSession").mockResolvedValue({
      user: { ...user, name: " " },
    } as Session);
    const update = mockFindOneAndUpdate(profileDoc({ name: "New user" }));

    await request(app).get("/api/profile/me");

    expect(update).toHaveBeenCalledWith(
      { userId: "user-1" },
      { $setOnInsert: { name: "New user" } },
      expect.anything()
    );
  });
});

describe("PUT /api/profile/me", () => {
  test("saves name, bio and location and answers 200", async () => {
    logIn();
    const doc = profileDoc({ name: "Ada", bio: "Math", location: "London" });
    const update = mockFindOneAndUpdate(doc);

    const response = await request(app)
      .put("/api/profile/me")
      .send({ name: "  Ada ", bio: "Math", location: "London" });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      id: String(doc._id),
      name: "Ada",
      bio: "Math",
      location: "London",
    });
    expect(update).toHaveBeenCalledWith(
      { userId: "user-1" },
      { name: "Ada", bio: "Math", location: "London" },
      expect.objectContaining({ upsert: true, runValidators: true })
    );
  });

  test("sets a missing bio and location to empty text", async () => {
    logIn();
    const update = mockFindOneAndUpdate(profileDoc({ name: "Ada" }));

    await request(app).put("/api/profile/me").send({ name: "Ada" });

    expect(update).toHaveBeenCalledWith(
      { userId: "user-1" },
      { name: "Ada", bio: "", location: "" },
      expect.anything()
    );
  });

  test.each([
    [{ name: "" }, "Name is required"],
    [{ name: "   " }, "Name is required"],
    [{}, "Name is required"],
    [{ name: 42 }, "Name is required"],
    [{ name: "Ada", bio: 1 }, "Bio and location must be text"],
    [{ name: "Ada", location: ["x"] }, "Bio and location must be text"],
    [{ name: "a".repeat(101) }, "Name must be at most 100 characters"],
    [
      { name: "Ada", bio: "b".repeat(501) },
      "Bio must be at most 500 characters",
    ],
    [
      { name: "Ada", location: "l".repeat(101) },
      "Location must be at most 100 characters",
    ],
  ])("answers 400 for %j", async (body, error) => {
    logIn();
    const update = vi.spyOn(Profile, "findOneAndUpdate");

    const response = await request(app).put("/api/profile/me").send(body);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error });
    expect(update).not.toHaveBeenCalled();
  });
});
