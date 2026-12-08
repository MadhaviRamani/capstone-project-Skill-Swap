import request from "supertest";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { app } from "../app";
import { auth } from "../auth";
import { Profile } from "../models/Profile";
import { Swap } from "../models/Swap";

type Session = Awaited<ReturnType<typeof auth.api.getSession>>;

/** Profile documents as mongoose would return them (built without a database). */
const me = new Profile({
  userId: "user-1",
  name: "Ada",
  offered: ["Guitar", "Math"],
});
const bob = new Profile({
  userId: "user-2",
  name: "Bob",
  offered: ["Spanish"],
});

const validBody = {
  to: String(bob._id),
  offeredSkill: "Guitar",
  wantedSkill: "Spanish",
  message: "Hi Bob!",
};

function logIn() {
  vi.spyOn(auth.api, "getSession").mockResolvedValue({
    user: { id: "user-1", name: "Ada", email: "ada@example.com" },
  } as Session);
}

/** `receiver` is what Profile.findById finds, `sender` what Profile.findOne finds. */
function mockProfiles(
  receiver: InstanceType<typeof Profile> | null,
  sender: InstanceType<typeof Profile> | null = me
) {
  vi.spyOn(Profile, "findById").mockResolvedValue(receiver);
  vi.spyOn(Profile, "findOne").mockResolvedValue(sender);
}

/** Swap.create answers with the document it would have saved. */
function mockCreate() {
  return vi
    .spyOn(Swap, "create")
    .mockImplementation((fields) => Promise.resolve(new Swap(fields) as never));
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("POST /api/swaps", () => {
  test("answers 401 without a session and creates nothing", async () => {
    vi.spyOn(auth.api, "getSession").mockResolvedValue(null);
    const create = vi.spyOn(Swap, "create");

    const response = await request(app).post("/api/swaps").send(validBody);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: "Not logged in" });
    expect(create).not.toHaveBeenCalled();
  });

  describe("logged in", () => {
    beforeEach(logIn);

    test("creates a pending request and answers 201", async () => {
      mockProfiles(bob);
      const create = mockCreate();

      const response = await request(app).post("/api/swaps").send(validBody);

      expect(response.status).toBe(201);
      expect(response.body).toEqual({
        id: expect.any(String),
        from: String(me._id),
        to: String(bob._id),
        offeredSkill: "Guitar",
        wantedSkill: "Spanish",
        message: "Hi Bob!",
        status: "pending",
        createdAt: expect.any(String),
      });
      expect(create).toHaveBeenCalledWith({
        from: me._id,
        to: bob._id,
        offeredSkill: "Guitar",
        wantedSkill: "Spanish",
        message: "Hi Bob!",
      });
    });

    test("finds the skills without case and saves them as the profiles spell them", async () => {
      mockProfiles(bob);
      const create = mockCreate();

      const response = await request(app)
        .post("/api/swaps")
        .send({
          to: ` ${String(bob._id)} `,
          offeredSkill: " guitar ",
          wantedSkill: "SPANISH",
        });

      expect(response.status).toBe(201);
      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({
          offeredSkill: "Guitar",
          wantedSkill: "Spanish",
          message: "",
        })
      );
    });

    test.each([
      [{}, "To, offered skill and wanted skill are required"],
      [
        { ...validBody, to: undefined },
        "To, offered skill and wanted skill are required",
      ],
      [
        { ...validBody, offeredSkill: " " },
        "To, offered skill and wanted skill are required",
      ],
      [
        { ...validBody, wantedSkill: 3 },
        "To, offered skill and wanted skill are required",
      ],
      [{ ...validBody, message: 1 }, "Message must be text"],
      [
        { ...validBody, message: "m".repeat(501) },
        "Message must be at most 500 characters",
      ],
    ])("answers 400 for %j", async (body, error) => {
      const findById = vi.spyOn(Profile, "findById");

      const response = await request(app).post("/api/swaps").send(body);

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ error });
      expect(findById).not.toHaveBeenCalled();
    });

    test("answers 404 when the receiver does not exist", async () => {
      mockProfiles(null);

      const response = await request(app)
        .post("/api/swaps")
        .send({ ...validBody, to: "000000000000000000000000" });

      expect(response.status).toBe(404);
      expect(response.body).toEqual({ error: "User not found" });
    });

    test("answers 404 when the receiver id is not an ObjectId", async () => {
      const response = await request(app)
        .post("/api/swaps")
        .send({ ...validBody, to: "abc" });

      expect(response.status).toBe(404);
      expect(response.body).toEqual({ error: "Not found" });
    });

    test("answers 400 when I send a request to myself", async () => {
      mockProfiles(me);
      const create = vi.spyOn(Swap, "create");

      const response = await request(app)
        .post("/api/swaps")
        .send({ ...validBody, to: String(me._id), wantedSkill: "Math" });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        error: "You cannot send a swap request to yourself",
      });
      expect(create).not.toHaveBeenCalled();
    });

    test("answers 400 when the offered skill is not one of mine", async () => {
      mockProfiles(bob);
      const create = vi.spyOn(Swap, "create");

      const response = await request(app)
        .post("/api/swaps")
        .send({ ...validBody, offeredSkill: "Spanish" });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        error: "Offered skill must be one of your offered skills",
      });
      expect(create).not.toHaveBeenCalled();
    });

    test("answers 400 when I have no profile yet", async () => {
      mockProfiles(bob, null);

      const response = await request(app).post("/api/swaps").send(validBody);

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        error: "Offered skill must be one of your offered skills",
      });
    });

    test("answers 400 when the wanted skill is not one of theirs", async () => {
      mockProfiles(bob);
      const create = vi.spyOn(Swap, "create");

      const response = await request(app)
        .post("/api/swaps")
        .send({ ...validBody, wantedSkill: "Guitar" });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        error: "Wanted skill must be one of their offered skills",
      });
      expect(create).not.toHaveBeenCalled();
    });
  });
});
