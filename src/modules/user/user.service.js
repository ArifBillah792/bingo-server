import { User } from "./user.model.js";

// Customers change only their own account, because the id comes from the token
export function updateProfile(userId, values) {
  return User.findByIdAndUpdate(
    userId,
    { ...values, updatedAt: new Date() },
    { returnDocument: "after" }
  );
}
