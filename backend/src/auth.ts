import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import mongoose from "mongoose";

// Better Auth reads BETTER_AUTH_SECRET and BETTER_AUTH_URL from the environment itself.
// A MongoClient only connects on its first query, so importing this file (and app.ts) in tests opens no connection.
const client = new mongoose.mongo.MongoClient(
  process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017/skill-swap"
);

export const auth = betterAuth({
  database: mongodbAdapter(client.db()),
  // The React app calls the auth routes, so its origin must be trusted.
  trustedOrigins: [process.env.CORS_ORIGIN ?? "http://localhost:5173"],
  socialProviders: {
    github: {
      clientId: process.env.GITHUB_CLIENT_ID ?? "",
      clientSecret: process.env.GITHUB_CLIENT_SECRET ?? "",
    },
  },
});
