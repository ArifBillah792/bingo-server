import { randomInt } from "node:crypto";
import { findPage, searchIn } from "../../lib/find-page.js";
import { HttpError } from "../../lib/http-error.js";
import { checkMinimumFee, MAX_PAYMENT } from "../../lib/payment-limits.js";
import { createSession, findValId, validatePayment } from "../../lib/sslcommerz.js";
import { notify } from "../request/request.notify.js";
import { requestService } from "../request/request.service.js";
import { Transaction } from "./payment.model.js";
import { isPaymentInReview } from "./payment.review.js";

// As in request.service.js, "owner" limits a query: { customerId: user._id }

const sortOptions = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
};

// The request number plus 6 random characters, like BG-261225-7KQ4M-X7P2QK.
// SSLCommerz allows at most 30 characters.
function createTranId(requestNumber) {
  const letters = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const code = Array.from({ length: 6 }, () => letters[randomInt(letters.length)]).join("");
  return `${requestNumber}-${code}`;
}

function getSessionValues(request, transaction) {
  // The client's own domain. Next.js forwards /api to Express, as for the login.
  const callbackUrl = `${process.env.BETTER_AUTH_URL}/api/v1/payments`;
  const { customer, pickup } = request;

  return {
    tran_id: transaction.tranId,
    total_amount: transaction.amount.toFixed(2),
    currency: transaction.currency,
    success_url: `${callbackUrl}/success`,
    fail_url: `${callbackUrl}/fail`,
    cancel_url: `${callbackUrl}/cancel`,
    ipn_url: `${callbackUrl}/ipn`,
    product_name: `Waste collection ${request.requestNumber}`,
    product_category: "Waste collection",
    product_profile: "non-physical-goods",
    shipping_method: "NO",
    num_of_item: 1,
    emi_option: 0,
    // SSLCommerz allows 50 characters in these fields
    cus_name: customer.name.slice(0, 50),
    cus_email: customer.email,
    cus_phone: customer.phone,
    cus_add1: pickup.address.slice(0, 50),
    cus_city: pickup.areaName.slice(0, 50),
    cus_country: "Bangladesh",
  };
}

async function checkCanPay(request) {
  if (request.paymentStatus === "PAID") {
    throw new HttpError(409, "ALREADY_PAID", "This request is already paid. Reload the page.");
  }
  if (request.status !== "AWAITING_PAYMENT") {
    throw new HttpError(409, "INVALID_STATUS", "This request cannot be paid now. Reload the page.");
  }
  if (await isPaymentInReview(request)) {
    throw new HttpError(
      409,
      "PAYMENT_IN_REVIEW",
      "We received a payment for this request and our team is checking it. Please do not pay again."
    );
  }
}

// Step 1: the customer clicked Pay Now. Returns the address of the gateway page.
async function start(owner, requestId) {
  await checkCanPay(await requestService.getOne(owner, requestId));
  await closeOldPayments(requestId);

  // Check it again, because an old payment may have turned out to be successful or in review
  const request = await requestService.getOne(owner, requestId);
  await checkCanPay(request);
  checkMinimumFee(request.finalFee, "The final fee", "Please contact our team.");
  if (request.finalFee > MAX_PAYMENT) {
    throw new HttpError(400, "FEE_TOO_HIGH", "This fee is too high for one online payment. Please contact our team.");
  }

  const transaction = await Transaction.create({
    tranId: createTranId(request.requestNumber),
    requestId: request._id,
    requestNumber: request.requestNumber,
    customerId: request.customerId,
    amount: request.finalFee,
  });
  await requestService.setPaymentStatus(request._id, "PENDING");

  try {
    return { url: await createSession(getSessionValues(request, transaction)) };
  } catch (error) {
    await markFailed(transaction.tranId, "The payment page could not be opened");
    throw error;
  }
}

// A customer may have closed the gateway page, or paid without us getting the message.
// So ask the gateway about every unfinished payment before a new one starts.
async function closeOldPayments(requestId) {
  const oldPayments = await Transaction.find({ requestId, status: "PENDING" });
  for (const { tranId } of oldPayments) {
    await checkWithGateway(tranId);
    // Changes nothing when the check above made it PAID
    await markFailed(tranId, "Not finished. A new payment was started.");
  }
}

async function checkWithGateway(tranId) {
  const valId = await findValId(tranId);
  if (valId) await confirm(tranId, valId);
}

// Compares whole numbers: ৳55.40 becomes 5540
function isRightAmount(transaction, result) {
  return (
    result.currency_type === transaction.currency &&
    Math.round(Number(result.amount) * 100) === Math.round(transaction.amount * 100)
  );
}

// Step 2: the only function that can make a payment PAID. The success page, the IPN and
// checkWithGateway all use it. Running it again for the same payment changes nothing.
async function confirm(tranId, valId) {
  const result = await validatePayment(valId);
  const isValid = result.status === "VALID" || result.status === "VALIDATED";
  if (!isValid || result.tran_id !== tranId) {
    throw new HttpError(400, "PAYMENT_NOT_VALID", "The gateway did not confirm this payment");
  }

  const transaction = await Transaction.findOne({ tranId });
  if (!transaction) throw notFound();
  if (transaction.status === "REVIEW") return;
  if (transaction.status === "PAID") {
    // Normally the request is PAID too. This repairs it if the server stopped in between.
    return requestService.markPaid(transaction.requestId);
  }

  const details = { valId, method: result.card_type };
  if (!isRightAmount(transaction, result)) {
    const received = `${result.amount} ${result.currency_type}`;
    return sendToReview(transaction, details, `Wrong amount: the gateway received ${received}`);
  }

  // risk_level 1 means that SSLCommerz thinks the payment may be fraud
  const isRisky = String(result.risk_level) === "1";
  if (isRisky) details.adminNote = "SSLCommerz marked this payment as risky";

  let paid;
  try {
    // FAILED is allowed too: a customer can try a second card on the same gateway page
    paid = await Transaction.findOneAndUpdate(
      { tranId, status: { $in: ["PENDING", "FAILED"] } },
      {
        $set: { ...details, status: "PAID", paidAt: new Date() },
        $unset: { failureReason: "", isCancelled: "" },
      },
      { returnDocument: "after" }
    );
  } catch (error) {
    // 11000: the unique index found another PAID transaction for this request
    if (error.code !== 11000) throw error;
    return sendToReview(transaction, details, "Second payment for a request that was already paid");
  }

  // null means that another callback finished this payment a moment ago
  if (!paid) return;
  await requestService.markPaid(paid.requestId);
  if (isRisky) await notifyAdmins(paid.requestId);
}

// Keeps a record of money that we cannot accept as a normal payment
async function sendToReview({ tranId }, details, adminNote) {
  const transaction = await Transaction.findOneAndUpdate(
    { tranId, status: { $in: ["PENDING", "FAILED"] } },
    {
      $set: { ...details, adminNote, status: "REVIEW", paidAt: new Date() },
      $unset: { failureReason: "", isCancelled: "" },
    }
  );
  if (!transaction) return; // already done
  await requestService.setPaymentStatus(transaction.requestId, "FAILED");
  await notifyAdmins(transaction.requestId);
}

async function notifyAdmins(requestId) {
  await notify("PAYMENT_REVIEW", await requestService.getOne({}, requestId), "system");
}

// Only a PENDING payment can fail, so a late failure never overwrites a PAID one
async function markFailed(tranId, failureReason, isCancelled = false) {
  const transaction = await Transaction.findOneAndUpdate(
    { tranId, status: "PENDING" },
    { status: "FAILED", failureReason, isCancelled }
  );
  if (transaction) await requestService.setPaymentStatus(transaction.requestId, "FAILED");
}

const notFound = () => new HttpError(404, "NOT_FOUND", "Payment not found");

function list(owner, { search, status, sort, page, limit }) {
  const filter = { ...owner, ...searchIn(["requestNumber", "tranId"], search) };
  if (status !== "all") filter.status = status;
  return findPage(Transaction, {
    filter,
    sort: sortOptions[sort],
    page,
    limit,
    select: "-adminNote",
  });
}

async function getOne(owner, tranId) {
  const transaction = await Transaction.findOne({ tranId, ...owner }).select("-adminNote");
  if (!transaction) throw notFound();
  return transaction;
}

// For the result page, when the gateway's message has not reached us
async function check(owner, tranId) {
  const { status } = await getOne(owner, tranId);
  if (status === "PENDING") await checkWithGateway(tranId);
  return getOne(owner, tranId);
}

// For the admin request page: every payment of one request, with the admin notes
function listByRequest(requestId) {
  return Transaction.find({ requestId }).sort(sortOptions.newest);
}

export const paymentService = { start, confirm, markFailed, list, getOne, check, listByRequest };
