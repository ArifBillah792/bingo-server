import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { jwt } from "better-auth/plugins";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import { User } from "../modules/user/user.model.js";
import { phoneSchema } from "./phone.js";
import { ROLES } from "./roles.js";

// Better Auth needs an open connection, so wait for Mongoose first
await connectDB();

export const auth = betterAuth({
  appName: "BinGo",
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,

  // Same connection as Mongoose. Passing the client turns on transactions.
  database: mongodbAdapter(mongoose.connection.db, {
    client: mongoose.connection.getClient(),
  }),

  emailAndPassword: { enabled: true },

  // Profiles change only through PATCH /api/v1/me, which checks every field
  disabledPaths: ["/update-user"],

  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      prompt: "select_account", // always let the user choose the Google account
    },
  },

  user: {
    modelName: "users",
    additionalFields: {
      // input: false means the browser can never set this field
      role: { type: ROLES, defaultValue: "customer", input: false },
      isActive: { type: "boolean", defaultValue: true, input: false },
      // Not required here, because Google users will have no phone at first
      phone: {
        type: "string",
        required: false,
        validator: { input: phoneSchema },
      },
    },
  },
  session: { modelName: "sessions" },
  account: {
    modelName: "accounts",
    // We do not verify emails at sign-up, so an email match does not prove that
    // both accounts belong to one person. Never join them automatically.
    accountLinking: { disableImplicitLinking: true },
  },
  verification: { modelName: "verifications" },

  // Google login errors with no other place to go are shown on the login page
  onAPIError: { errorURL: `${process.env.BETTER_AUTH_URL}/login` },

  hooks: {
    // Extra checks for the sign-up form. The name has the same limits as in the profile.
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/sign-up/email") return;

      const name = String(ctx.body?.name ?? "").trim();
      if (name.length < 2 || name.length > 80) {
        throw new APIError("BAD_REQUEST", {
          message: "Full name must have 2 to 80 characters",
        });
      }
      if (!ctx.body?.phone) {
        throw new APIError("BAD_REQUEST", {
          message: "Phone number is required",
        });
      }
      // Our form has no photo. A photo is added later through PATCH /api/v1/me,
      // which accepts only images from our own upload.
      if (ctx.body.image) {
        throw new APIError("BAD_REQUEST", {
          message: "Add a photo in your profile after sign-up",
        });
      }
    }),
  },

  databaseHooks: {
    session: {
      create: {
        // Every login creates a session, so this blocks deactivated users
        before: async (session) => {
          const user = await User.findById(session.userId);
          if (user?.isActive === false) {
            throw new APIError("FORBIDDEN", {
              code: "ACCOUNT_DEACTIVATED",
              message: "Your account has been deactivated",
            });
          }
        },
      },
    },
  },

  plugins: [
    jwt({
      jwt: {
        issuer: process.env.BETTER_AUTH_URL,
        audience: process.env.BETTER_AUTH_URL,
        expirationTime: "15m",
        // Keep only the id. Role and status are always read from MongoDB.
        definePayload: ({ user }) => ({ id: user.id }),
      },
    }),
  ],
});
