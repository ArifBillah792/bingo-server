import { Transaction } from "./payment.model.js";

// Ids of the requests that have a payment in REVIEW. The admin dashboard counts them and the
// admin list filters by them, so both always show the same number.
// distinct gives each id once, also when a request has two such payments.
export const findRequestIdsInReview = () => Transaction.distinct("requestId", { status: "REVIEW" });

// True while an admin still has to check money that this request received.
// Then the customer must not pay again.
export async function isPaymentInReview({ _id, status }) {
  if (status !== "AWAITING_PAYMENT") return false;
  return Boolean(await Transaction.exists({ requestId: _id, status: "REVIEW" }));
}
