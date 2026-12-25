import { getLastMonths } from "../../lib/dhaka-time.js";
import { HttpError } from "../../lib/http-error.js";
import { requestService } from "../request/request.service.js";
import { User } from "../user/user.model.js";
import { countPaymentsInReview, getCustomerNext, getOperatorNext } from "./dashboard.next.js";
import * as queries from "./dashboard.queries.js";

const MONTHS_IN_CHARTS = 6;

const countAll = (statusCounts) =>
  Object.values(statusCounts).reduce((sum, count) => sum + count, 0);

// Promise.all runs the queries at the same time, because none needs the result of another

async function getCustomer(customerId) {
  const owner = { customerId };
  const [statusCounts, collectedWeight, paidAmount, recent, next] = await Promise.all([
    queries.countByStatus(owner),
    queries.sumCollectedWeight(owner),
    queries.sumPayments(owner),
    requestService.list(owner, [], { status: "all", sort: "newest", page: 1, limit: 5 }),
    getCustomerNext(customerId),
  ]);

  return {
    next,
    cards: {
      totalRequests: countAll(statusCounts),
      pendingRequests: statusCounts.REQUESTED,
      scheduledPickups: statusCounts.SCHEDULED,
      completedRequests: statusCounts.COMPLETED,
      collectedWeight,
      paidAmount,
    },
    statusCounts,
    recentRequests: recent.items,
  };
}

const getOperatorCards = (statusCounts) => ({
  totalRequests: countAll(statusCounts),
  newRequests: statusCounts.APPROVED,
  scheduledPickups: statusCounts.SCHEDULED,
  // Collected, but not completed yet
  collectedRequests: statusCounts.COLLECTED + statusCounts.AWAITING_PAYMENT + statusCounts.PAID,
  completedRequests: statusCounts.COMPLETED,
});

async function getOperator(operatorId) {
  const owner = { operatorId };
  const [statusCounts, collectedWeight, byMonth, byCategory, next] = await Promise.all([
    queries.countByStatus(owner),
    queries.sumCollectedWeight(owner),
    queries.collectionsByMonth(owner, getLastMonths(MONTHS_IN_CHARTS)),
    queries.collectedByCategory(owner),
    getOperatorNext(operatorId),
  ]);
  return { next, cards: getOperatorCards(statusCounts), collectedWeight, byMonth, byCategory };
}

// For the operator details that an admin opens
async function getOperatorStatistics(id) {
  // The id in the URL is text. operator._id is the ObjectId that aggregations need.
  const operator = await User.findOne({ _id: id, role: "operator" });
  if (!operator) throw new HttpError(404, "NOT_FOUND", "Operator not found");

  const owner = { operatorId: operator._id };
  const [statusCounts, collectedWeight, recycling] = await Promise.all([
    queries.countByStatus(owner),
    queries.sumCollectedWeight(owner),
    queries.sumRecycling(owner),
  ]);
  return {
    ...getOperatorCards(statusCounts),
    collectedWeight,
    recycledWeight: recycling.recyclable,
  };
}

async function getAdmin() {
  const months = getLastMonths(MONTHS_IN_CHARTS);
  const [
    users,
    statusCounts,
    collectedWeight,
    recycling,
    revenue,
    requestsByMonth,
    revenueByMonth,
    collectionsByMonth,
    byCategory,
    byArea,
    recyclingByCategory,
    recyclingByCenter,
    paymentsInReview,
  ] = await Promise.all([
    queries.countUsersByRole(),
    queries.countByStatus({}),
    queries.sumCollectedWeight({}),
    queries.sumRecycling({}),
    queries.sumPayments({}),
    queries.requestsByMonth(months),
    queries.revenueByMonth(months),
    queries.collectionsByMonth({}, months),
    queries.collectedByCategory({}),
    queries.collectedByArea(),
    queries.recyclingByCategory(),
    queries.recyclingByCenter(),
    countPaymentsInReview(),
  ]);

  return {
    next: { waitingForApproval: statusCounts.REQUESTED, paymentsInReview },
    cards: {
      totalCustomers: users.customer ?? 0,
      totalOperators: users.operator ?? 0,
      totalRequests: countAll(statusCounts),
      pendingRequests: statusCounts.REQUESTED,
      scheduledPickups: statusCounts.SCHEDULED,
      completedRequests: statusCounts.COMPLETED,
      collectedWeight,
      recycledWeight: recycling.recyclable,
      revenue,
    },
    statusCounts,
    recycling,
    requestsByMonth,
    revenueByMonth,
    collectionsByMonth,
    byCategory,
    byArea,
    recyclingByCategory,
    recyclingByCenter,
  };
}

export const dashboardService = { getCustomer, getOperator, getOperatorStatistics, getAdmin };
