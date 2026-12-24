import { auth } from "./auth.js";

// Creates a user who logs in with email and password. The server chooses the role.
// It does not log anybody in, so the admin who calls it keeps their own session.
export async function createAccount({ password, ...user }) {
  const { internalAdapter, password: passwordTools } = await auth.$context;

  const hashedPassword = await passwordTools.hash(password);
  const created = await internalAdapter.createUser({ ...user, isActive: user.isActive ?? true });
  try {
    // Better Auth keeps passwords in "accounts", not in "users"
    await internalAdapter.linkAccount({
      userId: created.id,
      accountId: created.id,
      providerId: "credential",
      password: hashedPassword,
    });
  } catch (error) {
    // Do not leave a user behind who can never log in
    await internalAdapter.deleteUser(created.id);
    throw error;
  }
  return created;
}
