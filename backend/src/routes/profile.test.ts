import request from "supertest";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { app } from "../app";
import { auth } from "../auth";
import { Profile } from "../models/Profile";

type Session = Awaited<ReturnType<typeof auth.api.getSession>>;

const user = { id: "user-1", name: "Ada Lovelace", email: "ada@example.com" };

/** A profile document as mongoose would return it (built without a database). */
function profileDoc(fields: {
  name: string;
  bio?: string;
  location?: string;
  offered?: string[];
  wanted?: string[];
  meetingMode?: string;
}) {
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
  test("a profile saved before meetingMode existed counts as both", async () => {
    logIn();
    const doc = profileDoc({ name: "Ada" });
    // As if MongoDB had no meetingMode for this profile.
    doc.set("meetingMode", undefined);
    mockFindOneAndUpdate(doc);

    const response = await request(app).get("/api/profile/me");

    expect(response.body.meetingMode).toBe("both");
  });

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
      offered: [],
      wanted: [],
      meetingMode: "both",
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
      offered: [],
      wanted: [],
      meetingMode: "both",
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

  test("saves the meeting mode when it is given", async () => {
    logIn();
    const update = mockFindOneAndUpdate(
      profileDoc({ name: "Ada", meetingMode: "online" })
    );

    const response = await request(app)
      .put("/api/profile/me")
      .send({ name: "Ada", meetingMode: "online" });

    expect(response.status).toBe(200);
    expect(response.body.meetingMode).toBe("online");
    expect(update).toHaveBeenCalledWith(
      { userId: "user-1" },
      { name: "Ada", bio: "", location: "", meetingMode: "online" },
      expect.anything()
    );
  });

  test("keeps the saved meeting mode when it is not given", async () => {
    logIn();
    const update = mockFindOneAndUpdate(
      profileDoc({ name: "Ada", meetingMode: "in-person" })
    );

    const response = await request(app)
      .put("/api/profile/me")
      .send({ name: "Ada" });

    expect(response.body.meetingMode).toBe("in-person");
    const [, fields] = update.mock.calls[0];
    expect(fields).not.toHaveProperty("meetingMode");
  });

  test.each([
    [
      { name: "Ada", meetingMode: "zoom" },
      "Meeting mode must be online, in-person or both",
    ],
    [
      { name: "Ada", meetingMode: null },
      "Meeting mode must be online, in-person or both",
    ],
    [
      { name: "Ada", meetingMode: "" },
      "Meeting mode must be online, in-person or both",
    ],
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

describe("skills without a session", () => {
  beforeEach(() => {
    vi.spyOn(auth.api, "getSession").mockResolvedValue(null);
  });

  test("POST /api/profile/me/skills/offered answers 401", async () => {
    const response = await request(app)
      .post("/api/profile/me/skills/offered")
      .send({ name: "Guitar" });

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: "Not logged in" });
  });

  test("DELETE /api/profile/me/skills/offered/Guitar answers 401", async () => {
    const response = await request(app).delete(
      "/api/profile/me/skills/offered/Guitar"
    );

    expect(response.status).toBe(401);
  });
});

describe("POST /api/profile/me/skills/:list", () => {
  test.each(["offered", "wanted"] as const)(
    "adds a skill to %s and answers 201 with my profile",
    async (list) => {
      logIn();
      const doc = profileDoc({ name: "Ada" });
      mockFindOneAndUpdate(doc);
      const save = vi.spyOn(doc, "save").mockResolvedValue(doc);

      const response = await request(app)
        .post(`/api/profile/me/skills/${list}`)
        .send({ name: "  Guitar " });

      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({ [list]: ["Guitar"] });
      expect(save).toHaveBeenCalled();
    }
  );

  test("answers 409 when the skill is already in the list, ignoring case", async () => {
    logIn();
    const doc = profileDoc({ name: "Ada", offered: ["Guitar"] });
    mockFindOneAndUpdate(doc);
    const save = vi.spyOn(doc, "save");

    const response = await request(app)
      .post("/api/profile/me/skills/offered")
      .send({ name: "guitar" });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({ error: "Skill already in this list" });
    expect(save).not.toHaveBeenCalled();
  });

  test("allows the same skill in the other list", async () => {
    logIn();
    const doc = profileDoc({ name: "Ada", offered: ["Guitar"] });
    mockFindOneAndUpdate(doc);
    vi.spyOn(doc, "save").mockResolvedValue(doc);

    const response = await request(app)
      .post("/api/profile/me/skills/wanted")
      .send({ name: "Guitar" });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      offered: ["Guitar"],
      wanted: ["Guitar"],
    });
  });

  test.each([
    [{ name: "" }, "Skill name is required"],
    [{ name: "   " }, "Skill name is required"],
    [{}, "Skill name is required"],
    [{ name: 42 }, "Skill name is required"],
    [{ name: "s".repeat(51) }, "Skill name must be at most 50 characters"],
  ])("answers 400 for %j", async (body, error) => {
    logIn();
    const update = vi.spyOn(Profile, "findOneAndUpdate");

    const response = await request(app)
      .post("/api/profile/me/skills/offered")
      .send(body);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error });
    expect(update).not.toHaveBeenCalled();
  });

  test("answers 404 for a list that does not exist", async () => {
    logIn();
    const update = vi.spyOn(Profile, "findOneAndUpdate");

    const response = await request(app)
      .post("/api/profile/me/skills/other")
      .send({ name: "Guitar" });

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: "Not found" });
    expect(update).not.toHaveBeenCalled();
  });
});

describe("DELETE /api/profile/me/skills/:list/:name", () => {
  test("removes the skill and answers 200 with my profile", async () => {
    logIn();
    const doc = profileDoc({
      name: "Ada",
      offered: ["Guitar", "Chess"],
      wanted: ["Guitar"],
    });
    mockFindOneAndUpdate(doc);
    const save = vi.spyOn(doc, "save").mockResolvedValue(doc);

    const response = await request(app).delete(
      "/api/profile/me/skills/offered/guitar"
    );

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      offered: ["Chess"],
      wanted: ["Guitar"],
    });
    expect(save).toHaveBeenCalled();
  });

  test("handles a skill name with spaces and special characters", async () => {
    logIn();
    const doc = profileDoc({ name: "Ada", wanted: ["C++ & Rust"] });
    mockFindOneAndUpdate(doc);
    vi.spyOn(doc, "save").mockResolvedValue(doc);

    const response = await request(app).delete(
      `/api/profile/me/skills/wanted/${encodeURIComponent("C++ & Rust")}`
    );

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ wanted: [] });
  });

  test("answers 200 and saves nothing when the skill is not in the list", async () => {
    logIn();
    const doc = profileDoc({ name: "Ada", offered: ["Chess"] });
    mockFindOneAndUpdate(doc);
    const save = vi.spyOn(doc, "save");

    const response = await request(app).delete(
      "/api/profile/me/skills/offered/Guitar"
    );

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ offered: ["Chess"] });
    expect(save).not.toHaveBeenCalled();
  });

  test("answers 404 for a list that does not exist", async () => {
    logIn();

    const response = await request(app).delete(
      "/api/profile/me/skills/other/Guitar"
    );

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: "Not found" });
  });
});
