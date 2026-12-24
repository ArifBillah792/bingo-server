// The status table from the project rules: new status → allowed old statuses.
// Every status change must go through this table.
export const ALLOWED_FROM = {
  APPROVED: ["REQUESTED"],
  REJECTED: ["REQUESTED", "APPROVED", "SCHEDULED"],
  CANCELLED: ["REQUESTED", "APPROVED", "SCHEDULED"],
  SCHEDULED: ["APPROVED"],
  COLLECTED: ["SCHEDULED"],
  AWAITING_PAYMENT: ["COLLECTED"],
  PAID: ["AWAITING_PAYMENT"],
  COMPLETED: ["PAID"],
};

export const REQUEST_STATUSES = ["REQUESTED", ...Object.keys(ALLOWED_FROM)];

// Kept apart from the request status on purpose
export const PAYMENT_STATUSES = ["UNPAID", "PENDING", "PAID", "FAILED"];

// An admin can change the operator only before collection
export const REASSIGN_FROM = ["APPROVED", "SCHEDULED"];
