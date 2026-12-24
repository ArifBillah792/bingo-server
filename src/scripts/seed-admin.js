// Creates the first admin. Run it once with: npm run seed:admin
import mongoose from "mongoose";
import { auth } from "../lib/auth.js";

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password || password.length < 8) {
    throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD (at least 8 characters) in .env");
  }

  const { internalAdapter, password: passwordTools } = await auth.$context;

  const existing = await internalAdapter.findUserByEmail(email);
  if (existing?.user.role === "admin") {
    console.log("Admin already exists, nothing to do");
    return;
  }
  if (existing) {
    // Never turn an account that someone else signed up with into an admin
    throw new Error("ADMIN_EMAIL already belongs to a user who is not an admin");
  }

  const hashedPassword = await passwordTools.hash(password);
  const user = await internalAdapter.createUser({
    name: "BinGo Admin",
    email,
    emailVerified: true,
    role: "admin",
    isActive: true,
  });
  // Better Auth keeps passwords in "accounts", not in "users"
  await internalAdapter.linkAccount({
    userId: user.id,
    accountId: user.id,
    providerId: "credential",
    password: hashedPassword,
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
