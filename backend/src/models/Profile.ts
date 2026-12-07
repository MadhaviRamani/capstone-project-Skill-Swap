import { model, Schema, type InferSchemaType } from "mongoose";

export const NAME_MAX = 100;
export const BIO_MAX = 500;
export const LOCATION_MAX = 100;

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
  },
  {
    toJSON: {
      // Send { id, name, bio, location }: no _id, __v or userId.
      transform: (_doc, ret) => ({
        id: String(ret._id),
        name: ret.name,
        bio: ret.bio,
        location: ret.location,
      }),
    },
  }
);

export type ProfileData = InferSchemaType<typeof profileSchema>;

export const Profile = model("Profile", profileSchema);
