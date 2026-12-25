import { Transaction } from "../payment/payment.model.js";
import { RecyclingRecord } from "../recycling/recycling.model.js";
import { Request } from "../request/request.model.js";
import { REQUEST_STATUSES } from "../request/request.status.js";
import { User } from "../user/user.model.js";

// Every number on the dashboards comes from one of these aggregations.
// An aggregation sends the documents through a list of stages, one after another:
//   $match   keeps only some documents, like find()
//   $unwind  makes one document for each item of an array
//   $group   puts documents with the same _id together and counts or adds them
//   $lookup  reads matching documents from another collection, like a join
//   $project chooses which fields are in the answer
//
// "owner" limits the records, as in request.service.js: { customerId }, { operatorId }
// or {} for admins. Aggregations do not turn text into an ObjectId, so the id must
// already be an ObjectId (req.user._id is one).

// The collection date is saved together with the actual weights
const isCollected = { "collection.date": { $ne: null } };

// Weights and money have 2 decimals. This removes small errors like 0.30000000000000004.
const round = (value) => ({ $round: [value, 2] });

// The weight of one request: adds actualWeight of everything in its items array
const requestWeight = { $sum: "$items.actualWeight" };

// "2026-12" for a date, in Dhaka time
const monthOf = (field) => ({
  $dateToString: { date: field, format: "%Y-%m", timezone: "Asia/Dhaka" },
});

// The first moment of a month in Dhaka, which is 6 hours ahead of UTC
const startOf = (month) => new Date(`${month}-01T00:00:00+06:00`);

// A month without records is missing in the answer of $group. Here it gets zeros.
function fillMonths(months, rows, zeros) {
  return months.map((month) => ({
    month,
    ...(rows.find((row) => row.month === month) ?? zeros),
  }));
}

// { REQUESTED: 2, APPROVED: 0, ... } with every status
export async function countByStatus(owner) {
  const rows = await Request.aggregate([
    { $match: owner },
    // One group for each status. $sum: 1 adds 1 for each request, so it counts them.
    { $group: { _id: "$status", count: { $sum: 1 } } },
  ]);
  return Object.fromEntries(
    REQUEST_STATUSES.map((status) => [status, rows.find((row) => row._id === status)?.count ?? 0])
  );
}

// { customer: 5, operator: 3, admin: 1 }
export async function countUsersByRole() {
  const rows = await User.aggregate([
    // One group for each role
    { $group: { _id: "$role", count: { $sum: 1 } } },
  ]);
  return Object.fromEntries(rows.map((row) => [row._id, row.count]));
}

export async function sumCollectedWeight(owner) {
  const [total] = await Request.aggregate([
    { $match: { ...owner, ...isCollected } },
    // _id: null puts everything in one group, which gives one total
    { $group: { _id: null, weight: { $sum: requestWeight } } },
    { $project: { weight: round("$weight") } },
  ]);
  return total?.weight ?? 0; // no group at all when nothing was collected
}

// Only PAID transactions: confirm() in payment.service.js has checked them with the gateway.
// The unique index allows one PAID transaction for each request, so none counts twice.
export async function sumPayments(owner) {
  const [total] = await Transaction.aggregate([
    { $match: { ...owner, status: "PAID" } },
    { $group: { _id: null, amount: { $sum: "$amount" } } },
    { $project: { amount: round("$amount") } },
  ]);
  return total?.amount ?? 0;
}

// For the totals of the sorted waste
export async function sumRecycling(owner) {
  const [total] = await RecyclingRecord.aggregate([
    { $match: owner },
    {
      $group: {
        _id: null,
        recyclable: { $sum: "$recyclableWeight" },
        nonRecyclable: { $sum: "$nonRecyclableWeight" },
      },
    },
    { $project: { _id: 0, recyclable: round("$recyclable"), nonRecyclable: round("$nonRecyclable") } },
  ]);
  return total ?? { recyclable: 0, nonRecyclable: 0 };
}

export async function requestsByMonth(months) {
  const rows = await Request.aggregate([
    // Only the months of the chart
    { $match: { createdAt: { $gte: startOf(months[0]) } } },
    { $group: { _id: monthOf("$createdAt"), requests: { $sum: 1 } } },
    { $project: { _id: 0, month: "$_id", requests: 1 } },
  ]);
  return fillMonths(months, rows, { requests: 0 });
}

// The month of the collection date, not of the request
export async function collectionsByMonth(owner, months) {
  const rows = await Request.aggregate([
    { $match: { ...owner, "collection.date": { $gte: startOf(months[0]) } } },
    {
      $group: {
        _id: monthOf("$collection.date"),
        collections: { $sum: 1 },
        weight: { $sum: requestWeight },
      },
    },
    { $project: { _id: 0, month: "$_id", collections: 1, weight: round("$weight") } },
  ]);
  return fillMonths(months, rows, { collections: 0, weight: 0 });
}

export async function revenueByMonth(months) {
  const rows = await Transaction.aggregate([
    { $match: { status: "PAID", paidAt: { $gte: startOf(months[0]) } } },
    { $group: { _id: monthOf("$paidAt"), revenue: { $sum: "$amount" } } },
    { $project: { _id: 0, month: "$_id", revenue: round("$revenue") } },
  ]);
  return fillMonths(months, rows, { revenue: 0 });
}

// In the next four, $group uses the id, so a renamed category, area or center stays one row.
// $lookup then reads its name of today. It comes after $group, so it runs once for each
// row and not once for each request. $lookup gives an array, and $first takes its only item.
// $ifNull uses the name saved in the record if nothing was found.

export function collectedByCategory(owner) {
  return Request.aggregate([
    { $match: { ...owner, ...isCollected } },
    // A request with plastic and paper becomes two documents
    { $unwind: "$items" },
    // 0 kg means that this waste was not there after all
    { $match: { "items.actualWeight": { $gt: 0 } } },
    {
      $group: {
        _id: "$items.categoryId",
        savedName: { $last: "$items.categoryName" },
        weight: { $sum: "$items.actualWeight" },
      },
    },
    { $lookup: { from: "categories", localField: "_id", foreignField: "_id", as: "category" } },
    {
      $project: {
        name: { $ifNull: [{ $first: "$category.name" }, "$savedName"] },
        weight: round("$weight"),
      },
    },
    { $sort: { weight: -1, name: 1 } },
  ]);
}

export function collectedByArea() {
  return Request.aggregate([
    { $match: isCollected },
    {
      $group: {
        _id: "$pickup.areaId",
        savedName: { $last: "$pickup.areaName" },
        collections: { $sum: 1 },
        weight: { $sum: requestWeight },
      },
    },
    { $lookup: { from: "areas", localField: "_id", foreignField: "_id", as: "area" } },
    {
      $project: {
        // "Banani, Dhaka", because two cities can have an area with the same name
        name: {
          $ifNull: [
            { $concat: [{ $first: "$area.name" }, ", ", { $first: "$area.city" }] },
            "$savedName",
          ],
        },
        collections: 1,
        weight: round("$weight"),
      },
    },
    { $sort: { weight: -1, name: 1 } },
  ]);
}

export function recyclingByCategory() {
  return RecyclingRecord.aggregate([
    {
      $group: {
        _id: "$categoryId",
        savedName: { $last: "$categoryName" },
        weight: { $sum: "$actualWeight" },
        recyclable: { $sum: "$recyclableWeight" },
        nonRecyclable: { $sum: "$nonRecyclableWeight" },
      },
    },
    { $lookup: { from: "categories", localField: "_id", foreignField: "_id", as: "category" } },
    {
      $project: {
        name: { $ifNull: [{ $first: "$category.name" }, "$savedName"] },
        weight: round("$weight"),
        recyclable: round("$recyclable"),
        nonRecyclable: round("$nonRecyclable"),
      },
    },
    { $sort: { weight: -1, name: 1 } },
  ]);
}

export function recyclingByCenter() {
  return RecyclingRecord.aggregate([
    // Choosing a center is optional, so some records have none
    { $match: { centerId: { $ne: null } } },
    {
      $group: {
        _id: "$centerId",
        savedName: { $last: "$centerName" },
        weight: { $sum: "$actualWeight" },
        recyclable: { $sum: "$recyclableWeight" },
        nonRecyclable: { $sum: "$nonRecyclableWeight" },
      },
    },
    { $lookup: { from: "recyclingCenters", localField: "_id", foreignField: "_id", as: "center" } },
    {
      $project: {
        name: { $ifNull: [{ $first: "$center.name" }, "$savedName"] },
        weight: round("$weight"),
        recyclable: round("$recyclable"),
        nonRecyclable: round("$nonRecyclable"),
      },
    },
    { $sort: { weight: -1, name: 1 } },
  ]);
}
