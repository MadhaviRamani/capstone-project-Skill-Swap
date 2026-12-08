import { model, Schema, type InferSchemaType } from "mongoose";

import { SKILL_MAX } from "./Profile";

export const MESSAGE_MAX = 500;

export const SWAP_STATUSES = ["pending", "accepted", "declined"] as const;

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
  },
  {
    toJSON: {
      // Send { id, from, to, offeredSkill, wantedSkill, message, status, createdAt }: no _id or __v.
      transform: (_doc, ret) => ({
        id: String(ret._id),
        from: String(ret.from),
        to: String(ret.to),
        offeredSkill: ret.offeredSkill,
        wantedSkill: ret.wantedSkill,
        message: ret.message,
        status: ret.status,
        createdAt: ret.createdAt,
      }),
    },
  }
);

export type SwapData = InferSchemaType<typeof swapSchema>;

export const Swap = model("Swap", swapSchema);
