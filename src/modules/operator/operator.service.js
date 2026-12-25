import { auth } from "../../lib/auth.js";
import { createAccount } from "../../lib/create-account.js";
import { createCrudService } from "../../lib/crud-service.js";
import { HttpError } from "../../lib/http-error.js";
import { isReferenced } from "../../lib/usage.js";
import { User } from "../user/user.model.js";

const { internalAdapter, password: passwordTools } = await auth.$context;

// The one place that decides if an operator can be deleted.
// assignedOperatorIds also has operators who were replaced later.
async function wasEverAssigned(id) {
  return (
    (await isReferenced("requests", "assignedOperatorIds", id)) ||
    (await isReferenced("recyclingRecords", "operatorId", id))
  );
}

const crud = createCrudService({
  Model: User,
  label: "Operator",
  searchFields: ["name", "email", "phone"],
  isUsed: wasEverAssigned,
  // Without this, an admin or customer could be edited or deleted here
  baseFilter: { role: "operator" },
  // Also removes the operator's password and login sessions
  deleteItem: (id) => internalAdapter.deleteUser(id),
});

async function checkEmailIsFree(email, ownId) {
  const existing = await internalAdapter.findUserByEmail(email);
  if (existing && existing.user.id !== ownId) {
    throw new HttpError(409, "EMAIL_TAKEN", "This email already has a BinGo account");
  }
}

async function create(values) {
  await checkEmailIsFree(values.email);
  const { id } = await createAccount({ ...values, role: "operator" });
  return User.findById(id);
}

async function update(id, values) {
  if (values.email) await checkEmailIsFree(values.email, id);

  const operator = await crud.update(id, { ...values, updatedAt: new Date() });
  // verifyToken already blocks the API. This also ends every open login.
  if (values.isActive === false) await internalAdapter.deleteUserSessions(id);
  return operator;
}

// Gives an operator a new temporary password. Nobody can read the old one, because
// only its hash is saved, and here the hash is replaced.
async function setPassword(id, password) {
  const operator = await User.exists({ _id: id, role: "operator" });
  if (!operator) throw new HttpError(404, "NOT_FOUND", "Operator not found");

  await internalAdapter.updatePassword(id, await passwordTools.hash(password));

  // End every open login. First the sessions, so no new JWT can be made from them.
  // Then the date, which stops the JWTs that were already made.
  await internalAdapter.deleteUserSessions(id);
  const now = new Date();
  await User.updateOne({ _id: id }, { tokensValidAfter: now, updatedAt: now });
}

export const operatorService = { ...crud, create, update, setPassword };
