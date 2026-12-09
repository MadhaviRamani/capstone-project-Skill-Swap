import request from "supertest";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { app } from "../app";
import { auth } from "../auth";
import { Profile } from "../models/Profile";
import { Swap } from "../models/Swap";

type Session = Awaited<ReturnType<typeof auth.api.getSession>>;

/** Profile and swap documents as mongoose would return them (built without a database). */
const me = new Profile({ userId: "user-1", name: "Ada" });
const bob = new Profile({ userId: "user-2", name: "Bob", location: "Berlin" });
const clara = new Profile({ userId: "user-3", name: "Clara" });

/** Bob asked me: he teaches me Spanish, I teach him Guitar. */
const fromBob = new Swap({
  from: bob._id,
  to: me._id,
  offeredSkill: "Spanish",
  wantedSkill: "Guitar",
  status: "accepted",
});
/** I asked Bob too: I teach him Math, he teaches me Cooking. */
const toBob = new Swap({
  from: me._id,
  to: bob._id,
  offeredSkill: "Math",
  wantedSkill: "Cooking",
  status: "accepted",
});
/** I asked Clara: I teach her Guitar, she teaches me Piano. */
const toClara = new Swap({
  from: me._id,
  to: clara._id,
  offeredSkill: "Guitar",
  wantedSkill: "Piano",
  status: "accepted",
});

function logIn() {
  vi.spyOn(auth.api, "getSession").mockResolvedValue({
    user: { id: "user-1", name: "Ada", email: "ada@example.com" },
  } as Session);
}

/** `swaps` is what Swap.find finds, `partners` what Profile.find finds. */
function mockData(
  swaps: InstanceType<typeof Swap>[],
  partners: InstanceType<typeof Profile>[]
) {
  vi.spyOn(Profile, "findOne").mockResolvedValue(me);
  const findSwaps = vi.spyOn(Swap, "find").mockResolvedValue(swaps);
  const findProfiles = vi.spyOn(Profile, "find").mockResolvedValue(partners);
  return { findSwaps, findProfiles };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("GET /api/partners", () => {
  test("answers 401 without a session", async () => {
    vi.spyOn(auth.api, "getSession").mockResolvedValue(null);

    const response = await request(app).get("/api/partners");

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: "Not logged in" });
  });

  describe("logged in", () => {
    beforeEach(logIn);

    test("answers [] when I have no profile yet", async () => {
      vi.spyOn(Profile, "findOne").mockResolvedValue(null);
      const findSwaps = vi.spyOn(Swap, "find");

      const response = await request(app).get("/api/partners");

      expect(response.status).toBe(200);
      expect(response.body).toEqual([]);
      expect(findSwaps).not.toHaveBeenCalled();
    });

    test("looks only for my accepted swaps, sent or received", async () => {
      const { findSwaps } = mockData([], []);

      await request(app).get("/api/partners");

      expect(findSwaps).toHaveBeenCalledWith({
        status: "accepted",
        $or: [{ from: me._id }, { to: me._id }],
      });
    });

    test("lists each partner once with the swaps from my point of view", async () => {
      const { findProfiles } = mockData(
        [fromBob, toBob, toClara],
        [bob, clara]
      );

      const response = await request(app).get("/api/partners");

      expect(response.status).toBe(200);
      expect(response.body).toEqual([
        {
          id: String(bob._id),
          name: "Bob",
          location: "Berlin",
          swaps: [
            {
              id: String(fromBob._id),
              theyTeach: "Spanish",
              iTeach: "Guitar",
            },
            { id: String(toBob._id), theyTeach: "Cooking", iTeach: "Math" },
          ],
        },
        {
          id: String(clara._id),
          name: "Clara",
          location: "",
          swaps: [
            { id: String(toClara._id), theyTeach: "Piano", iTeach: "Guitar" },
          ],
        },
      ]);
      const [filter, , options] = findProfiles.mock.calls[0];
      expect(filter).toEqual({
        _id: { $in: [String(bob._id), String(clara._id)] },
      });
      expect(options).toEqual({
        collation: { locale: "en", strength: 2 },
        sort: { name: 1 },
      });
    });

    test("leaves out partners whose profile is gone", async () => {
      mockData([fromBob, toClara], [clara]);

      const response = await request(app).get("/api/partners");

      expect(response.body).toHaveLength(1);
      expect(response.body[0].name).toBe("Clara");
    });

    test("answers [] without accepted swaps", async () => {
      mockData([], []);

      const response = await request(app).get("/api/partners");

      expect(response.status).toBe(200);
      expect(response.body).toEqual([]);
    });
  });
});
