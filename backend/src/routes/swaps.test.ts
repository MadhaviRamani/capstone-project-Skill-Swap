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
        sessions: [],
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

/** A swap document as mongoose would return it (built without a database). */
function swapDoc(fields: {
  from: InstanceType<typeof Profile>;
  to: InstanceType<typeof Profile>;
  status?: string;
}) {
  return new Swap({
    from: fields.from._id,
    to: fields.to._id,
    offeredSkill: "Spanish",
    wantedSkill: "Guitar",
    message: "Hola!",
    status: fields.status ?? "pending",
  });
}

/** Profile.findOne finds `sender` (me), Profile.find finds the profiles for the names. */
function mockMeAndNames(myProfile: InstanceType<typeof Profile> | null = me) {
  vi.spyOn(Profile, "findOne").mockResolvedValue(myProfile);
  return vi.spyOn(Profile, "find").mockResolvedValue([me, bob] as never);
}

describe("GET /api/swaps", () => {
  test("answers 401 without a session", async () => {
    vi.spyOn(auth.api, "getSession").mockResolvedValue(null);

    const response = await request(app).get("/api/swaps");

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: "Not logged in" });
  });

  describe("logged in", () => {
    beforeEach(logIn);

    test("lists the swaps I sent and received with names and direction", async () => {
      const received = swapDoc({ from: bob, to: me });
      const sent = swapDoc({ from: me, to: bob, status: "accepted" });
      mockMeAndNames();
      const find = vi
        .spyOn(Swap, "find")
        .mockResolvedValue([received, sent] as never);

      const response = await request(app).get("/api/swaps");

      expect(response.status).toBe(200);
      expect(response.body).toEqual([
        {
          id: String(received._id),
          from: String(bob._id),
          to: String(me._id),
          offeredSkill: "Spanish",
          wantedSkill: "Guitar",
          message: "Hola!",
          status: "pending",
          createdAt: expect.any(String),
          sessions: [],
          fromName: "Bob",
          toName: "Ada",
          direction: "received",
        },
        expect.objectContaining({
          id: String(sent._id),
          status: "accepted",
          fromName: "Ada",
          toName: "Bob",
          direction: "sent",
        }),
      ]);
      expect(find).toHaveBeenCalledWith(
        { $or: [{ from: me._id }, { to: me._id }] },
        null,
        { sort: { createdAt: -1 } }
      );
    });

    test("names a deleted profile 'Unknown user'", async () => {
      vi.spyOn(Profile, "findOne").mockResolvedValue(me);
      vi.spyOn(Profile, "find").mockResolvedValue([me] as never);
      vi.spyOn(Swap, "find").mockResolvedValue([
        swapDoc({ from: bob, to: me }),
      ] as never);

      const response = await request(app).get("/api/swaps");

      expect(response.body[0]).toMatchObject({
        fromName: "Unknown user",
        toName: "Ada",
      });
    });

    test("answers an empty list when I have no profile yet", async () => {
      vi.spyOn(Profile, "findOne").mockResolvedValue(null);
      const find = vi.spyOn(Swap, "find");

      const response = await request(app).get("/api/swaps");

      expect(response.status).toBe(200);
      expect(response.body).toEqual([]);
      expect(find).not.toHaveBeenCalled();
    });
  });
});

describe("PUT /api/swaps/:id", () => {
  test("answers 401 without a session", async () => {
    vi.spyOn(auth.api, "getSession").mockResolvedValue(null);

    const response = await request(app)
      .put("/api/swaps/000000000000000000000000")
      .send({ status: "accepted" });

    expect(response.status).toBe(401);
  });

  describe("logged in", () => {
    beforeEach(logIn);

    test.each(["accepted", "declined"])(
      "the receiver sets the status to %s and gets 200",
      async (status) => {
        const swap = swapDoc({ from: bob, to: me });
        vi.spyOn(Swap, "findById").mockResolvedValue(swap);
        const save = vi.spyOn(swap, "save").mockResolvedValue(swap);
        mockMeAndNames();

        const response = await request(app)
          .put(`/api/swaps/${String(swap._id)}`)
          .send({ status });

        expect(response.status).toBe(200);
        expect(response.body).toMatchObject({
          id: String(swap._id),
          status,
          fromName: "Bob",
          direction: "received",
        });
        expect(save).toHaveBeenCalled();
      }
    );

    test.each([
      [{}],
      [{ status: "pending" }],
      [{ status: "maybe" }],
      [{ status: 1 }],
    ])("answers 400 for %j", async (body) => {
      const findById = vi.spyOn(Swap, "findById");

      const response = await request(app)
        .put("/api/swaps/000000000000000000000000")
        .send(body);

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        error: "Status must be accepted or declined",
      });
      expect(findById).not.toHaveBeenCalled();
    });

    test("answers 404 for an unknown swap", async () => {
      vi.spyOn(Swap, "findById").mockResolvedValue(null);

      const response = await request(app)
        .put("/api/swaps/000000000000000000000000")
        .send({ status: "accepted" });

      expect(response.status).toBe(404);
      expect(response.body).toEqual({ error: "Swap not found" });
    });

    test("answers 404 for an id that is not an ObjectId", async () => {
      const response = await request(app)
        .put("/api/swaps/abc")
        .send({ status: "accepted" });

      expect(response.status).toBe(404);
      expect(response.body).toEqual({ error: "Not found" });
    });

    test("answers 403 for the sender", async () => {
      const swap = swapDoc({ from: me, to: bob });
      vi.spyOn(Swap, "findById").mockResolvedValue(swap);
      const save = vi.spyOn(swap, "save");
      mockMeAndNames();

      const response = await request(app)
        .put(`/api/swaps/${String(swap._id)}`)
        .send({ status: "accepted" });

      expect(response.status).toBe(403);
      expect(response.body).toEqual({
        error: "Only the receiver can answer this request",
      });
      expect(save).not.toHaveBeenCalled();
    });

    test("answers 403 when I have no profile", async () => {
      vi.spyOn(Swap, "findById").mockResolvedValue(
        swapDoc({ from: bob, to: me })
      );
      mockMeAndNames(null);

      const response = await request(app)
        .put("/api/swaps/000000000000000000000000")
        .send({ status: "declined" });

      expect(response.status).toBe(403);
    });

    test("answers 409 when the request was already answered", async () => {
      const swap = swapDoc({ from: bob, to: me, status: "declined" });
      vi.spyOn(Swap, "findById").mockResolvedValue(swap);
      const save = vi.spyOn(swap, "save");
      mockMeAndNames();

      const response = await request(app)
        .put(`/api/swaps/${String(swap._id)}`)
        .send({ status: "accepted" });

      expect(response.status).toBe(409);
      expect(response.body).toEqual({
        error: "This request was already answered",
      });
      expect(save).not.toHaveBeenCalled();
    });
  });
});

const carl = new Profile({ userId: "user-3", name: "Carl", offered: [] });

/** A date and time one day from now, as the client sends it. */
const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

const onlineBody = {
  startsAt: tomorrow,
  type: "online",
  link: "https://meet.google.com/abc-defg-hij",
};
const inPersonBody = {
  startsAt: tomorrow,
  type: "in-person",
  place: "  Café Central  ",
};

/** An accepted swap between me and Bob that Swap.findById finds; save does not touch a database. */
function mockAcceptedSwap(status = "accepted") {
  const swap = swapDoc({ from: bob, to: me, status });
  vi.spyOn(Swap, "findById").mockResolvedValue(swap);
  const save = vi.spyOn(swap, "save").mockResolvedValue(swap);
  return { swap, save };
}

describe("POST /api/swaps/:id/sessions", () => {
  test("answers 401 without a session", async () => {
    vi.spyOn(auth.api, "getSession").mockResolvedValue(null);

    const response = await request(app)
      .post("/api/swaps/000000000000000000000000/sessions")
      .send(onlineBody);

    expect(response.status).toBe(401);
  });

  describe("logged in", () => {
    beforeEach(logIn);

    test("proposes an online session and answers 201 with the swap", async () => {
      const { swap, save } = mockAcceptedSwap();
      mockMeAndNames();

      const response = await request(app)
        .post(`/api/swaps/${String(swap._id)}/sessions`)
        .send(onlineBody);

      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({
        id: String(swap._id),
        fromName: "Bob",
        direction: "received",
      });
      expect(response.body.sessions).toEqual([
        {
          id: expect.any(String),
          proposedBy: String(me._id),
          startsAt: tomorrow,
          type: "online",
          link: "https://meet.google.com/abc-defg-hij",
          place: "",
          status: "proposed",
        },
      ]);
      expect(save).toHaveBeenCalled();
    });

    test("proposes an in-person session with a trimmed place and no link", async () => {
      const { swap } = mockAcceptedSwap();
      mockMeAndNames();

      const response = await request(app)
        .post(`/api/swaps/${String(swap._id)}/sessions`)
        .send({ ...inPersonBody, link: "https://ignored.example" });

      expect(response.status).toBe(201);
      expect(response.body.sessions[0]).toMatchObject({
        type: "in-person",
        place: "Café Central",
        link: "",
      });
    });

    test.each([
      [{}, "Start must be a date and time"],
      [
        { ...onlineBody, startsAt: "tomorrow" },
        "Start must be a date and time",
      ],
      [{ ...onlineBody, startsAt: 123 }, "Start must be a date and time"],
      [
        { ...onlineBody, startsAt: "2020-01-01T10:00:00.000Z" },
        "Start must be in the future",
      ],
      [{ ...onlineBody, type: "phone" }, "Type must be online or in-person"],
      [{ ...onlineBody, link: 5 }, "Link and place must be text"],
      [
        { ...onlineBody, link: "" },
        "Online sessions need an https:// meeting link",
      ],
      [
        { ...onlineBody, link: "javascript:alert(1)" },
        "Online sessions need an https:// meeting link",
      ],
      [
        { ...onlineBody, link: "not a url" },
        "Online sessions need an https:// meeting link",
      ],
      [
        { ...onlineBody, link: `https://x.com/${"a".repeat(500)}` },
        "Link must be at most 500 characters",
      ],
      [{ ...inPersonBody, place: "   " }, "In-person sessions need a place"],
      [
        { ...inPersonBody, place: "a".repeat(101) },
        "Place must be at most 100 characters",
      ],
    ])("answers 400 for %j", async (body, error) => {
      const findById = vi.spyOn(Swap, "findById");

      const response = await request(app)
        .post("/api/swaps/000000000000000000000000/sessions")
        .send(body);

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ error });
      expect(findById).not.toHaveBeenCalled();
    });

    test("answers 404 for an unknown swap", async () => {
      vi.spyOn(Swap, "findById").mockResolvedValue(null);

      const response = await request(app)
        .post("/api/swaps/000000000000000000000000/sessions")
        .send(onlineBody);

      expect(response.status).toBe(404);
      expect(response.body).toEqual({ error: "Swap not found" });
    });

    test("answers 404 for an id that is not an ObjectId", async () => {
      const response = await request(app)
        .post("/api/swaps/abc/sessions")
        .send(onlineBody);

      expect(response.status).toBe(404);
      expect(response.body).toEqual({ error: "Not found" });
    });

    test.each([
      ["someone who is not in the swap", carl],
      ["someone without a profile", null],
    ])("answers 403 for %s", async (_name, profile) => {
      const { save } = mockAcceptedSwap();
      mockMeAndNames(profile);

      const response = await request(app)
        .post("/api/swaps/000000000000000000000000/sessions")
        .send(onlineBody);

      expect(response.status).toBe(403);
      expect(response.body).toEqual({
        error: "Only the two people of this swap can book a session",
      });
      expect(save).not.toHaveBeenCalled();
    });

    test.each(["pending", "declined"])(
      "answers 409 for a %s swap",
      async (status) => {
        const { save } = mockAcceptedSwap(status);
        mockMeAndNames();

        const response = await request(app)
          .post("/api/swaps/000000000000000000000000/sessions")
          .send(onlineBody);

        expect(response.status).toBe(409);
        expect(response.body).toEqual({
          error: "Sessions can only be booked for an accepted swap",
        });
        expect(save).not.toHaveBeenCalled();
      }
    );
  });
});

describe("PUT /api/swaps/:id/sessions/:sessionId", () => {
  /** An accepted swap with one session that `proposer` proposed. */
  function mockSwapWithSession(
    proposer: InstanceType<typeof Profile>,
    status = "proposed"
  ) {
    const { swap, save } = mockAcceptedSwap();
    swap.sessions.push({
      proposedBy: proposer._id,
      startsAt: new Date(tomorrow),
      type: "online",
      link: "https://meet.google.com/abc-defg-hij",
      status,
    });
    const sessionId = String(swap.sessions[0]._id);
    return {
      swap,
      save,
      url: `/api/swaps/${String(swap._id)}/sessions/${sessionId}`,
    };
  }

  test("answers 401 without a session", async () => {
    vi.spyOn(auth.api, "getSession").mockResolvedValue(null);

    const response = await request(app)
      .put(
        "/api/swaps/000000000000000000000000/sessions/000000000000000000000000"
      )
      .send({ status: "confirmed" });

    expect(response.status).toBe(401);
  });

  describe("logged in", () => {
    beforeEach(logIn);

    test.each(["confirmed", "declined"])(
      "the other person sets the status to %s and gets 200",
      async (status) => {
        const { swap, save, url } = mockSwapWithSession(bob);
        mockMeAndNames();

        const response = await request(app).put(url).send({ status });

        expect(response.status).toBe(200);
        expect(response.body).toMatchObject({
          id: String(swap._id),
          direction: "received",
        });
        expect(response.body.sessions[0]).toMatchObject({
          proposedBy: String(bob._id),
          status,
        });
        expect(save).toHaveBeenCalled();
      }
    );

    test.each([
      [{}],
      [{ status: "proposed" }],
      [{ status: "accepted" }],
      [{ status: true }],
    ])("answers 400 for %j", async (body) => {
      const findById = vi.spyOn(Swap, "findById");

      const response = await request(app)
        .put(
          "/api/swaps/000000000000000000000000/sessions/000000000000000000000000"
        )
        .send(body);

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        error: "Status must be confirmed or declined",
      });
      expect(findById).not.toHaveBeenCalled();
    });

    test("answers 404 for an unknown swap", async () => {
      vi.spyOn(Swap, "findById").mockResolvedValue(null);

      const response = await request(app)
        .put(
          "/api/swaps/000000000000000000000000/sessions/000000000000000000000000"
        )
        .send({ status: "confirmed" });

      expect(response.status).toBe(404);
      expect(response.body).toEqual({ error: "Swap not found" });
    });

    test.each(["000000000000000000000000", "abc"])(
      "answers 404 for an unknown session %s",
      async (sessionId) => {
        const { swap, save } = mockSwapWithSession(bob);
        mockMeAndNames();

        const response = await request(app)
          .put(`/api/swaps/${String(swap._id)}/sessions/${sessionId}`)
          .send({ status: "confirmed" });

        expect(response.status).toBe(404);
        expect(response.body).toEqual({ error: "Session not found" });
        expect(save).not.toHaveBeenCalled();
      }
    );

    test("answers 403 for the person who proposed the session", async () => {
      const { save, url } = mockSwapWithSession(me);
      mockMeAndNames();

      const response = await request(app)
        .put(url)
        .send({ status: "confirmed" });

      expect(response.status).toBe(403);
      expect(response.body).toEqual({
        error: "Only the other person can answer this session",
      });
      expect(save).not.toHaveBeenCalled();
    });

    test("answers 403 for someone who is not in the swap", async () => {
      const { save, url } = mockSwapWithSession(bob);
      mockMeAndNames(carl);

      const response = await request(app)
        .put(url)
        .send({ status: "confirmed" });

      expect(response.status).toBe(403);
      expect(response.body).toEqual({
        error: "Only the two people of this swap can answer a session",
      });
      expect(save).not.toHaveBeenCalled();
    });

    test("answers 409 when the session was already answered", async () => {
      const { save, url } = mockSwapWithSession(bob, "declined");
      mockMeAndNames();

      const response = await request(app)
        .put(url)
        .send({ status: "confirmed" });

      expect(response.status).toBe(409);
      expect(response.body).toEqual({
        error: "This session was already answered",
      });
      expect(save).not.toHaveBeenCalled();
    });
  });
});
