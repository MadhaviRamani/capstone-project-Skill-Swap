import { model, Schema, type InferSchemaType } from "mongoose";

export const NAME_MAX = 100;
export const BIO_MAX = 500;
export const LOCATION_MAX = 100;
export const SKILL_MAX = 50;

/** The two skill lists of a profile. */
export const SKILL_LISTS = ["offered", "wanted"] as const;
export type SkillList = (typeof SKILL_LISTS)[number];

/** How someone can swap: online (video call), in person, or both. */
export const MEETING_MODES = ["online", "in-person", "both"] as const;
export type MeetingMode = (typeof MEETING_MODES)[number];

const skillName = { type: String, trim: true, maxlength: SKILL_MAX };

/** One profile per user. `userId` is the id of the Better Auth user. */
const profileSchema = new Schema(
  {
    userId: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true, maxlength: NAME_MAX },
    bio: { type: String, default: "", trim: true, maxlength: BIO_MAX },
    location: {
      type: String,
      default: "",
      trim: true,
      maxlength: LOCATION_MAX,
    },
    // Skills I can teach and skills I want to learn: names only, no duplicates per list.
    offered: { type: [skillName], default: [] },
    wanted: { type: [skillName], default: [] },
    meetingMode: { type: String, enum: MEETING_MODES, default: "both" },
  },
  {
    toJSON: {
      // Send { id, name, bio, location, offered, wanted, meetingMode }: no _id, __v or userId.
      transform: (_doc, ret) => ({
        id: String(ret._id),
        name: ret.name,
        bio: ret.bio,
        location: ret.location,
        offered: ret.offered,
        wanted: ret.wanted,
        // Profiles saved before meetingMode existed count as "both".
        meetingMode: ret.meetingMode ?? "both",
      }),
    },
  }
);

export type ProfileData = InferSchemaType<typeof profileSchema>;

export const Profile = model("Profile", profileSchema);
