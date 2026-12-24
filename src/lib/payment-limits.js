import { HttpError } from "./http-error.js";

// SSLCommerz accepts one payment from ৳10.00 to ৳500,000.00.
// The minimum is also in bingo-client/lib/pickup.js: change both.
export const MIN_PAYMENT = 10;
export const MAX_PAYMENT = 500000;

// Stops a fee that nobody could pay later. We never add an extra amount to reach the minimum.
export function checkMinimumFee(fee, label, advice) {
  if (fee >= MIN_PAYMENT) return;
  throw new HttpError(
    400,
    "FEE_TOO_LOW",
    `${label} is ৳${fee.toFixed(2)}, but an online payment must be at least ৳${MIN_PAYMENT.toFixed(2)}. ${advice}`
  );
}
