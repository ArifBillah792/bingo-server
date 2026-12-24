import { randomInt } from "node:crypto";
import { getDhakaNow } from "../../lib/dhaka-time.js";
import { calculateFee } from "../../lib/fee.js";
import { findPage, searchIn } from "../../lib/find-page.js";
import { HttpError } from "../../lib/http-error.js";
import { Area } from "../area/area.model.js";
import { Category } from "../category/category.model.js";
import { User } from "../user/user.model.js";
import { Request } from "./request.model.js";
import { ALLOWED_FROM, REASSIGN_FROM } from "./request.status.js";

// "owner" limits every query to the requests a user may reach:
//   customer: { customerId: user._id }     admin: {} (all requests)

const sortOptions = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
};

// Like BG-261225-7KQ4M. Letters that look like numbers (O, I, L) are left out.
function createRequestNumber() {
  const letters = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const code = Array.from({ length: 5 }, () => letters[randomInt(letters.length)]).join("");
  return `BG-${getDhakaNow().date.slice(2).replaceAll("-", "")}-${code}`;
}

// The browser sends only category ids and weights. Names and prices come from MongoDB.
async function buildItems(items) {
  const categories = await Category.find({
    _id: { $in: items.map((item) => item.categoryId) },
    isActive: true,
  });
  const categoryById = new Map(categories.map((category) => [category.id, category]));

  return items.map((item) => {
    const category = categoryById.get(item.categoryId);
    if (!category) {
      throw new HttpError(
        409,
        "CATEGORY_UNAVAILABLE",
        "One of the chosen categories is no longer available. Reload the page and choose again."
      );
    }
    return { ...item, categoryName: category.name, unitPrice: category.pricePerKg };
  });
}

async function create(user, { items, pickup }) {
  if (!user.phone) {
    throw new HttpError(400, "PHONE_REQUIRED", "Add your phone number before you request a pickup");
  }

  const area = await Area.findOne({ _id: pickup.areaId, isActive: true });
  if (!area) {
    throw new HttpError(
      409,
      "AREA_UNAVAILABLE",
      "This area is no longer available. Reload the page and choose another one."
    );
  }
  const savedItems = await buildItems(items);

  const values = {
    customerId: user._id,
    customer: { name: user.name, email: user.email, phone: user.phone },
    items: savedItems,
    pickup: { ...pickup, areaName: `${area.name}, ${area.city}` },
    estimatedFee: calculateFee(savedItems, "estimatedWeight"),
    statusHistory: [{ status: "REQUESTED", by: "customer", at: new Date() }],
  };

  // The unique index refuses a number that already exists. Then try another one.
  for (let attempt = 1; ; attempt++) {
    try {
      return await Request.create({ ...values, requestNumber: createRequestNumber() });
    } catch (error) {
      if (error.code !== 11000 || attempt === 5) throw error;
    }
  }
}

function list(owner, searchFields, query) {
  const { search, status, paymentStatus = "all", operatorId, sort, page, limit } = query;
  const filter = { ...owner, ...searchIn(searchFields, search) };
  if (status !== "all") filter.status = status;
  if (paymentStatus !== "all") filter.paymentStatus = paymentStatus;
  if (operatorId) filter.operatorId = operatorId;

  return findPage(Request, {
    filter,
    sort: sortOptions[sort],
    page,
    limit,
    select: "-assignedOperatorIds -statusHistory",
  });
}

// Adds the operator's name and phone, and hides the internal operator list
const withDetails = (query) =>
  query.select("-assignedOperatorIds").populate("operator", "name phone");

// Somebody else's request gives the same answer as a request that does not exist
const notFound = () => new HttpError(404, "NOT_FOUND", "Request not found");

async function getOne(owner, id) {
  const request = await withDetails(Request.findOne({ _id: id, ...owner }));
  if (!request) throw notFound();
  return request;
}

// Changes a request only while its status is one of allowedStatuses. The check and
// the change are one database step, so two clicks at the same time cannot both succeed.
async function updateIfStatus(owner, id, allowedStatuses, changes) {
  const request = await withDetails(
    Request.findOneAndUpdate({ _id: id, ...owner, status: { $in: allowedStatuses } }, changes, {
      returnDocument: "after",
      runValidators: true,
    })
  );
  if (request) return request;

  const { status } = await getOne(owner, id); // 404 when it does not exist
  const statusText = status.toLowerCase().replace("_", " ");
  throw new HttpError(
    409,
    "INVALID_STATUS",
    `This cannot be done now, because the request is ${statusText}. Reload the page.`
  );
}

// The one place where a request gets a new status. It also adds a line to the history.
function changeStatus(owner, id, newStatus, by, { $set, ...otherChanges } = {}) {
  return updateIfStatus(owner, id, ALLOWED_FROM[newStatus], {
    ...otherChanges,
    $set: { ...$set, status: newStatus },
    $push: { statusHistory: { status: newStatus, by, at: new Date() } },
  });
}

function cancel(owner, id, by) {
  return changeStatus(owner, id, "CANCELLED", by);
}

function reject(id, reason) {
  return changeStatus({}, id, "REJECTED", "admin", { $set: { rejectionReason: reason } });
}

async function checkOperatorIsActive(operatorId) {
  const operator = await User.exists({ _id: operatorId, role: "operator", isActive: true });
  if (!operator) {
    throw new HttpError(409, "OPERATOR_UNAVAILABLE", "Choose an active operator");
  }
}

// $addToSet adds the id only when it is not in the list yet
const assignTo = (operatorId) => ({
  $set: { operatorId },
  $addToSet: { assignedOperatorIds: operatorId },
});

async function approve(id, operatorId) {
  await checkOperatorIsActive(operatorId);
  return changeStatus({}, id, "APPROVED", "admin", assignTo(operatorId));
}

// Status and confirmed schedule stay the same. Only the operator changes.
async function reassign(id, operatorId) {
  await checkOperatorIsActive(operatorId);
  return updateIfStatus({}, id, REASSIGN_FROM, assignTo(operatorId));
}

export const requestService = { create, list, getOne, cancel, approve, reassign, reject };
