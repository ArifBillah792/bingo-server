import { randomInt } from "node:crypto";
import { getDhakaNow } from "../../lib/dhaka-time.js";
import { calculateFee } from "../../lib/fee.js";
import { findPage, searchIn } from "../../lib/find-page.js";
import { HttpError } from "../../lib/http-error.js";
import { checkMinimumFee } from "../../lib/payment-limits.js";
import { Area } from "../area/area.model.js";
import { Category } from "../category/category.model.js";
import { findRequestIdsInReview } from "../payment/payment.review.js";
import "../recycling/recycling.model.js"; // populate("recyclingRecords") needs this model
import { User } from "../user/user.model.js";
import { Request } from "./request.model.js";
import { notify } from "./request.notify.js";
import { ALLOWED_FROM, REASSIGN_FROM } from "./request.status.js";

// "owner" limits every query to the requests a user may reach:
//   customer: { customerId: user._id }     operator: { operatorId: user._id }
//   admin: {} (all requests)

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
  const estimatedFee = calculateFee(savedItems, "estimatedWeight");
  checkMinimumFee(estimatedFee, "The estimated fee", "Add more waste and try again.");

  const values = {
    customerId: user._id,
    customer: { name: user.name, email: user.email, phone: user.phone },
    items: savedItems,
    pickup: { ...pickup, areaName: `${area.name}, ${area.city}` },
    estimatedFee,
    statusHistory: [{ status: "REQUESTED", by: "customer", at: new Date() }],
  };

  // The unique index refuses a number that already exists. Then try another one.
  for (let attempt = 1; ; attempt++) {
    try {
      const request = await Request.create({ ...values, requestNumber: createRequestNumber() });
      await notify("REQUESTED", request, "customer");
      return request;
    } catch (error) {
      if (error.code !== 11000 || attempt === 5) throw error;
    }
  }
}

async function list(owner, searchFields, query) {
  const { search, status, paymentStatus = "all", operatorId, sort, page, limit } = query;
  const filter = { ...owner, ...searchIn(searchFields, search) };
  if (status !== "all") filter.status = status;
  if (paymentStatus === "REVIEW") filter._id = { $in: await findRequestIdsInReview() };
  else if (paymentStatus !== "all") filter.paymentStatus = paymentStatus;
  if (operatorId) filter.operatorId = operatorId;

  return findPage(Request, {
    filter,
    sort: sortOptions[sort],
    page,
    limit,
    select: "-assignedOperatorIds -statusHistory",
  });
}

// Adds the operator's name and phone and the recycling records, and hides the internal operator list
const withDetails = (query) =>
  query
    .select("-assignedOperatorIds")
    .populate("operator", "name phone")
    .populate("recyclingRecords", "-operatorId");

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

// The one place where a request gets a new status. It also adds a line to the history
// and sends the notifications.
async function changeStatus(owner, id, newStatus, by, { $set, ...otherChanges } = {}) {
  const request = await updateIfStatus(owner, id, ALLOWED_FROM[newStatus], {
    ...otherChanges,
    $set: { ...$set, status: newStatus },
    $push: { statusHistory: { status: newStatus, by, at: new Date() } },
  });
  // Wait for it, because Vercel may stop the function as soon as the response is sent
  await notify(newStatus, request, by);
  return request;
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
  const request = await updateIfStatus({}, id, REASSIGN_FROM, assignTo(operatorId));
  await notify("REASSIGNED", request, "admin");
  return request;
}

function schedule(owner, id, { date, slot }) {
  return changeStatus(owner, id, "SCHEDULED", "operator", { $set: { schedule: { date, slot } } });
}

// The operator sends only weights. The fee uses the prices saved in the request.
async function collect(owner, id, { weights, ...collection }) {
  const request = await getOne(owner, id);
  const weightById = new Map(weights.map((item) => [item.categoryId, item.actualWeight]));

  const isComplete =
    weights.length === request.items.length &&
    request.items.every((item) => weightById.has(item.categoryId.toString()));
  if (!isComplete) {
    throw new HttpError(400, "WEIGHTS_INCOMPLETE", "Enter the weight of every category in the request");
  }

  const items = request.items.map((item) => ({
    ...item.toObject(),
    actualWeight: weightById.get(item.categoryId.toString()),
  }));

  const finalFee = calculateFee(items, "actualWeight");
  checkMinimumFee(
    finalFee,
    "The final fee",
    "Nothing was saved. Check the weights. If they are right, ask an admin to cancel the request."
  );

  return changeStatus(owner, id, "COLLECTED", "operator", {
    $set: {
      items,
      finalFee,
      collection: { ...collection, date: new Date() },
    },
  });
}

// The fee was calculated and saved in collect(). Here the operator only agrees to it.
function confirmFee(owner, id) {
  return changeStatus(owner, id, "AWAITING_PAYMENT", "operator");
}

// Only recycling.service.js calls this, after it has checked that every category is processed
function complete(owner, id) {
  return changeStatus(owner, id, "COMPLETED", "operator");
}

// Only payment.service.js calls the next two functions. No URL leads to them directly.

// Called after the gateway has confirmed the money. The second call changes nothing.
async function markPaid(id) {
  try {
    await changeStatus({}, id, "PAID", "system", { $set: { paymentStatus: "PAID" } });
  } catch (error) {
    // The request is already PAID (or COMPLETED), so there is nothing left to do
    if (error.code !== "INVALID_STATUS") throw error;
  }
}

// PENDING or FAILED. The status check means that it can never overwrite PAID.
async function setPaymentStatus(id, paymentStatus) {
  await Request.updateOne({ _id: id, status: "AWAITING_PAYMENT" }, { paymentStatus });
}

export const requestService = {
  create,
  list,
  getOne,
  cancel,
  approve,
  reassign,
  reject,
  schedule,
  collect,
  confirmFee,
  complete,
  markPaid,
  setPaymentStatus,
};
