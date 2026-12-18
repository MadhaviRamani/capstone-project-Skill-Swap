import { model, Schema, type InferSchemaType } from "mongoose";

import { LOCATION_MAX, SKILL_MAX } from "./Profile";

export const MESSAGE_MAX = 500;

export const SWAP_STATUSES = ["pending", "accepted", "declined"] as const;

/** How a session takes place: a video call (with a link) or in person (at a place). */
export const SESSION_TYPES = ["online", "in-person"] as const;
export type SessionType = (typeof SESSION_TYPES)[number];

export const SESSION_STATUSES = ["proposed", "confirmed", "declined"] as const;

export const LINK_MAX = 500;
export const PLACE_MAX = LOCATION_MAX;

/** A session of an accepted swap: one person proposes it, the other confirms or declines it. */
const sessionSchema = new Schema({
  // Profile id of the person who proposed the session.
  proposedBy: { type: Schema.Types.ObjectId, ref: "Profile", required: true },
  startsAt: { type: Date, required: true },
  type: { type: String, enum: SESSION_TYPES, required: true },
  // Meeting link (https://) for online sessions, "" otherwise.
  link: { type: String, default: "", trim: true, maxlength: LINK_MAX },
  // Place for in-person sessions, "" otherwise.
  place: { type: String, default: "", trim: true, maxlength: PLACE_MAX },
  status: { type: String, enum: SESSION_STATUSES, default: "proposed" },
  createdAt: { type: Date, default: Date.now, immutable: true },
});

type SessionFields = {
  _id?: unknown;
  proposedBy: unknown;
  startsAt: unknown;
  type: unknown;
  link: unknown;
  place: unknown;
  status: unknown;
};

/** A session as the API sends it: { id, proposedBy, startsAt, type, link, place, status }. */
function sessionToJSON(session: SessionFields) {
  return {
    id: String(session._id),
    proposedBy: String(session.proposedBy),
    startsAt: session.startsAt,
    type: session.type,
    link: session.link,
    place: session.place,
    status: session.status,
  };
}

/** A swap request: "I teach you `offeredSkill`, you teach me `wantedSkill`". */
const swapSchema = new Schema(
  {
    // Profile ids: `from` sent the request, `to` receives it.
    from: { type: Schema.Types.ObjectId, ref: "Profile", required: true },
    to: { type: Schema.Types.ObjectId, ref: "Profile", required: true },
    // One of the sender's offered skills.
    offeredSkill: {
      type: String,
      required: true,
      trim: true,
      maxlength: SKILL_MAX,
    },
    // One of the receiver's offered skills: what the sender wants to learn.
    wantedSkill: {
      type: String,
      required: true,
      trim: true,
      maxlength: SKILL_MAX,
    },
    message: { type: String, default: "", trim: true, maxlength: MESSAGE_MAX },
    status: { type: String, enum: SWAP_STATUSES, default: "pending" },
    createdAt: { type: Date, default: Date.now, immutable: true },
    sessions: { type: [sessionSchema], default: [] },
  },
  {
    toJSON: {
      // Send { id, from, to, offeredSkill, wantedSkill, message, status, createdAt, sessions }:
      // no _id or __v.
      transform: (_doc, ret) => ({
        id: String(ret._id),
        from: String(ret.from),
        to: String(ret.to),
        offeredSkill: ret.offeredSkill,
        wantedSkill: ret.wantedSkill,
        message: ret.message,
        status: ret.status,
        createdAt: ret.createdAt,
        sessions: (ret.sessions ?? []).map(sessionToJSON),
      }),
    },
  }
);

export type SwapData = InferSchemaType<typeof swapSchema>;

export const Swap = model("Swap", swapSchema);
