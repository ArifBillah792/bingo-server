import { getDhakaNow } from "../../lib/dhaka-time.js";
import { PICKUP_SLOTS } from "../../lib/pickup-slots.js";
import { Transaction } from "../payment/payment.model.js";
import { findRequestIdsInReview } from "../payment/payment.review.js";
import { Request } from "../request/request.model.js";

// The data of the "What to do next" card on each dashboard

// Unfinished requests, most important first: a payment needs the customer, a scheduled
// pickup needs them at home, and in the other statuses they only wait.
const CUSTOMER_PRIORITY = [
  "AWAITING_PAYMENT",
  "SCHEDULED",
  "COLLECTED",
  "APPROVED",
  "REQUESTED",
  "PAID",
];

// One request, or null when nothing is active
export async function getCustomerNext(customerId) {
  const requests = await Request.find({ customerId, status: { $in: CUSTOMER_PRIORITY } })
    .select("requestNumber status paymentStatus finalFee schedule")
    // For two requests with the same status: the earlier pickup, then the older request
    .sort({ "schedule.date": 1, createdAt: 1 })
    .lean(); // plain objects, so we can add a field below

  const priority = (request) => CUSTOMER_PRIORITY.indexOf(request.status);
  const [next] = requests.sort((a, b) => priority(a) - priority(b));
  if (!next) return null;

  // Money that an admin still has to check: do not ask the customer to pay again
  const isPaymentInReview =
    next.status === "AWAITING_PAYMENT" &&
    Boolean(await Transaction.exists({ requestId: next._id, status: "REVIEW" }));
  return { ...next, isPaymentInReview };
}

// How many requests wait for one kind of work, and the one that waits longest
async function getTask(filter, sort) {
  const [count, oldest] = await Promise.all([
    Request.countDocuments(filter),
    Request.findOne(filter).sort(sort).select("_id"),
  ]);
  return { count, oldestId: oldest?._id };
}

export async function getOperatorNext(operatorId) {
  const today = getDhakaNow().date;
  const byLastChange = { updatedAt: 1 };

  const [todayPickups, weights, fees, sorting, newRequests] = await Promise.all([
    Request.find({ operatorId, status: "SCHEDULED", "schedule.date": today })
      .select("requestNumber pickup.areaName schedule.slot")
      .sort({ createdAt: 1 }),
    // Pickups of earlier days without weights. Dates like "2026-12-25" compare correctly as text.
    getTask(
      { operatorId, status: "SCHEDULED", "schedule.date": { $lt: today } },
      { "schedule.date": 1 }
    ),
    getTask({ operatorId, status: "COLLECTED" }, byLastChange),
    getTask({ operatorId, status: "PAID" }, byLastChange),
    getTask({ operatorId, status: "APPROVED" }, byLastChange),
  ]);

  // Morning first. As text, "12 PM" would come before "9 AM".
  const slotOrder = (request) => PICKUP_SLOTS.indexOf(request.schedule.slot);
  todayPickups.sort((a, b) => slotOrder(a) - slotOrder(b));

  return { todayPickups, weights, fees, sorting, newRequests };
}

export async function countPaymentsInReview() {
  return (await findRequestIdsInReview()).length;
}
