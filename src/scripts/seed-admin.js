// Creates the first admin. Run it once with: npm run seed:admin
import mongoose from "mongoose";
import { auth } from "../lib/auth.js";
import { createAccount } from "../lib/create-account.js";

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password || password.length < 8) {
    throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD (at least 8 characters) in .env");
  }

  const { internalAdapter } = await auth.$context;

  const existing = await internalAdapter.findUserByEmail(email);
  if (existing?.user.role === "admin") {
    console.log("Admin already exists, nothing to do");
    return;
  }
  if (existing) {
    // Never turn an account that someone else signed up with into an admin
    throw new Error("ADMIN_EMAIL already belongs to a user who is not an admin");
  }

  await createAccount({
    name: "BinGo Admin",
    email,
    password,
    emailVerified: true,
    role: "admin",
  });
  console.log("Admin created");
}

try {
  await seedAdmin();
} catch (error) {
  console.error("Seed failed:", error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
