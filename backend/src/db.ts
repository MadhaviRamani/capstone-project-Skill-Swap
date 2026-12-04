import mongoose from "mongoose";

export async function connectToDatabase(): Promise<void> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error(
      "MONGODB_URI is missing. Copy .env.example to .env and set it."
    );
  }
  await mongoose.connect(uri);
  console.log(`Connected to MongoDB database "${mongoose.connection.name}"`);
}
