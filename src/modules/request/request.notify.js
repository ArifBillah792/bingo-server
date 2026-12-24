import { Notification } from "../notification/notification.model.js";
import { User } from "../user/user.model.js";

// Who gets which message for each event: [title, message]. "by" is who did the action.
// COMPLETED starts working when Phase 8 calls changeStatus.
function getMessages(event, request, by) {
  const number = request.requestNumber;

  switch (event) {
    case "REQUESTED":
      return { admins: ["New collection request", `${request.customer.name} sent request ${number}.`] };
    case "APPROVED":
      return {
        customer: ["Request approved", `${number} was approved and has an operator.`],
        operator: ["New assigned request", `${number} was given to you. Confirm the pickup date.`],
      };
    case "REASSIGNED":
      return { operator: ["New assigned request", `${number} was given to you.`] };
    case "REJECTED":
      return {
        customer: ["Request rejected", `${number} was rejected. Open it to see the reason.`],
        operator: ["Request rejected", `${number} was rejected by an admin. Do not collect it.`],
      };
    case "CANCELLED":
      return {
        // Customers do not need a message about their own click
        customer: by !== "customer" && ["Request cancelled", `${number} was cancelled by our team.`],
        operator: ["Request cancelled", `${number} was cancelled. Do not collect it.`],
      };
    case "SCHEDULED":
      return { customer: ["Pickup scheduled", `The pickup date of ${number} is confirmed.`] };
    case "COLLECTED":
      return { customer: ["Waste collected", `The waste of ${number} was collected and weighed.`] };
    case "AWAITING_PAYMENT":
      return {
        customer: ["Payment due", `The final fee of ${number} is ৳${request.finalFee.toFixed(2)}.`],
      };
    case "PAID":
      return {
        customer: ["Payment completed", `We received your payment for ${number}.`],
        operator: ["Request paid", `${number} is paid. You can record the recycling now.`],
      };
    case "PAYMENT_REVIEW":
      return { admins: ["Payment needs a check", `A payment for ${number} needs your review. Open it to see why.`] };
    case "COMPLETED":
      return { customer: ["Recycling completed", `${number} is finished. See the recycling summary.`] };
  }
}

// Saves the notifications of one event. It never throws: the main action is already
// done, so a problem here is only written to the log.
export async function notify(event, request, by) {
  try {
    const { customer, operator, admins } = getMessages(event, request, by);
    const notifications = [];
    const add = (userId, folder, [title, message]) =>
      notifications.push({ userId, title, message, link: `${folder}/requests/${request._id}` });

    if (customer) add(request.customerId, "/dashboard", customer);
    // A request that is not approved yet has no operator
    if (operator && request.operatorId) add(request.operatorId, "/operator", operator);
    if (admins) {
      const activeAdmins = await User.find({ role: "admin", isActive: true }).select("_id");
      for (const admin of activeAdmins) add(admin._id, "/admin", admins);
    }
    await Notification.insertMany(notifications);
  } catch (error) {
    console.error(`Notification for ${event} failed:`, error.message);
  }
}
