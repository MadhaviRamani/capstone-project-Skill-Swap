import request from "supertest";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { app } from "../app";
import { auth } from "../auth";
import { Profile } from "../models/Profile";

type Session = Awaited<ReturnType<typeof auth.api.getSession>>;

/** Profile documents as mongoose would return them (built without a database). */
const ada = new Profile({
  userId: "user-1",
  name: "Ada",
  location: "London",
  offered: ["Math"],
  wanted: ["Guitar"],
});
const bob = new Profile({
  userId: "user-2",
  name: "Bob",
  offered: ["Guitar", "Chess"],
  wanted: [],
  meetingMode: "online",
});

const QUERY_OPTIONS = {
  collation: { locale: "en", strength: 2 },
  sort: { name: 1 },
};

function mockFind(docs: InstanceType<typeof Profile>[]) {
  return vi.spyOn(Profile, "find").mockResolvedValue(docs as never);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("without a session", () => {
  beforeEach(() => {
    vi.spyOn(auth.api, "getSession").mockResolvedValue(null);
  });

  test("GET /api/users answers 200 with all users and their skills", async () => {
    const find = mockFind([ada, bob]);

    const response = await request(app).get("/api/users");

    expect(response.status).toBe(200);
    expect(response.body).toEqual([
      {
        id: String(ada._id),
        name: "Ada",
        bio: "",
        location: "London",
        offered: ["Math"],
        wanted: ["Guitar"],
        meetingMode: "both",
      },
      {
        id: String(bob._id),
        name: "Bob",
        bio: "",
        location: "",
        offered: ["Guitar", "Chess"],
        wanted: [],
        meetingMode: "online",
      },
    ]);
    expect(find).toHaveBeenCalledWith({}, null, QUERY_OPTIONS);
  });

  test("answers 200 with an empty list when there are no users", async () => {
    mockFind([]);

    const response = await request(app).get("/api/users");

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  test("?skill= keeps only users who offer that skill, ignoring case", async () => {
    const find = mockFind([bob]);

    const response = await request(app).get("/api/users?skill=%20GUITAR%20");

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(1);
    expect(response.body[0]).toMatchObject({ name: "Bob" });
    expect(find).toHaveBeenCalledWith(
      { offered: "GUITAR" },
      null,
      QUERY_OPTIONS
    );
  });

  test("an empty ?skill= lists everyone", async () => {
    const find = mockFind([ada, bob]);

    await request(app).get("/api/users?skill=%20");

    expect(find).toHaveBeenCalledWith({}, null, QUERY_OPTIONS);
  });

  test.each(["online", "in-person"])(
    "?mode=%s keeps users who meet that way or both (also old profiles without a mode)",
    async (mode) => {
      const find = mockFind([bob]);

      const response = await request(app).get(`/api/users?mode=${mode}`);

      expect(response.status).toBe(200);
      expect(find).toHaveBeenCalledWith(
        { meetingMode: { $in: [mode, "both", null] } },
        null,
        QUERY_OPTIONS
      );
    }
  );

  test("?mode= works together with ?skill=", async () => {
    const find = mockFind([bob]);

    await request(app).get("/api/users?skill=guitar&mode=online");

    expect(find).toHaveBeenCalledWith(
      {
        offered: "guitar",
        meetingMode: { $in: ["online", "both", null] },
      },
      null,
      QUERY_OPTIONS
    );
  });

  test("an empty ?mode= lists everyone", async () => {
    const find = mockFind([ada, bob]);

    await request(app).get("/api/users?mode=");

    expect(find).toHaveBeenCalledWith({}, null, QUERY_OPTIONS);
  });

  test.each(["zoom", "both", "online&mode=in-person"])(
    "answers 400 for ?mode=%s",
    async (mode) => {
      const find = vi.spyOn(Profile, "find");

      const response = await request(app).get(`/api/users?mode=${mode}`);

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        error: "Mode must be online or in-person",
      });
      expect(find).not.toHaveBeenCalled();
    }
  );

  test("answers 400 when skill is given twice", async () => {
    const find = vi.spyOn(Profile, "find");

    const response = await request(app).get("/api/users?skill=a&skill=b");

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: "Skill must be text" });
    expect(find).not.toHaveBeenCalled();
  });
});

describe("with a session", () => {
  test("does not list my own profile", async () => {
    vi.spyOn(auth.api, "getSession").mockResolvedValue({
      user: { id: "user-1", name: "Ada", email: "ada@example.com" },
    } as Session);
    const find = mockFind([bob]);

    const response = await request(app).get("/api/users?skill=chess");

    expect(response.status).toBe(200);
    expect(find).toHaveBeenCalledWith(
      { offered: "chess", userId: { $ne: "user-1" } },
      null,
      QUERY_OPTIONS
    );
  });
});

describe("GET /api/users/:id", () => {
  beforeEach(() => {
    vi.spyOn(auth.api, "getSession").mockResolvedValue(null);
  });

  test("answers 200 with the profile, without a login", async () => {
    const findById = vi.spyOn(Profile, "findById").mockResolvedValue(bob);

    const response = await request(app).get(`/api/users/${String(bob._id)}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      id: String(bob._id),
      name: "Bob",
      bio: "",
      location: "",
      offered: ["Guitar", "Chess"],
      wanted: [],
      meetingMode: "online",
    });
    expect(findById).toHaveBeenCalledWith(String(bob._id));
  });

  test("answers 404 for an unknown id", async () => {
    vi.spyOn(Profile, "findById").mockResolvedValue(null);

    const response = await request(app).get(
      "/api/users/000000000000000000000000"
    );

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: "User not found" });
  });

  test("answers 404 for an id that is not an ObjectId", async () => {
    const response = await request(app).get("/api/users/abc");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: "Not found" });
  });
});
