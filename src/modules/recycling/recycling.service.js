import { HttpError } from "../../lib/http-error.js";
import { RecyclingCenter } from "../recycling-center/recycling-center.model.js";
import { Request } from "../request/request.model.js";
import { requestService } from "../request/request.service.js";
import { RecyclingRecord } from "./recycling.model.js";

// "owner" is always { operatorId }, so operators reach only their own requests

async function list(owner, query) {
  const { items, meta } = await requestService.list(
    { ...owner, status: { $in: ["PAID", "COMPLETED"] } },
    ["requestNumber", "customer.name", "items.categoryName"],
    query
  );
  // The list shows how many categories are done
  await Request.populate(items, { path: "recyclingRecords", select: "requestId categoryId status" });
  return { items, meta };
}

// Weights have at most 2 decimals. Whole numbers avoid 0.1 + 0.2 = 0.30000000000000004.
const toWhole = (weight) => Math.round(weight * 100);

async function record(owner, requestId, values) {
  const { categoryId, recyclableWeight, nonRecyclableWeight, centerId, notes } = values;

  const request = await requestService.getOne(owner, requestId);
  if (request.status !== "PAID") {
    throw new HttpError(
      409,
      "INVALID_STATUS",
      "Recycling can be recorded only after the payment and before the request is completed. Reload the page."
    );
  }

  const item = request.items.find((item) => item.categoryId.toString() === categoryId);
  if (!item) {
    throw new HttpError(400, "CATEGORY_NOT_IN_REQUEST", "This category is not part of the request");
  }
  if (item.actualWeight === 0) {
    throw new HttpError(400, "NOTHING_COLLECTED", "Nothing was collected in this category, so there is nothing to record");
  }
  if (toWhole(recyclableWeight) + toWhole(nonRecyclableWeight) !== toWhole(item.actualWeight)) {
    throw new HttpError(
      400,
      "WEIGHTS_DO_NOT_MATCH",
      `The two weights together must be exactly ${item.actualWeight} kg`
    );
  }

  let center;
  if (centerId) {
    center = await RecyclingCenter.findOne({ _id: centerId, isActive: true });
    if (!center) {
      throw new HttpError(409, "CENTER_UNAVAILABLE", "This recycling center is no longer available. Choose another one.");
    }
  }

  try {
    await RecyclingRecord.create({
      requestId,
      categoryId,
      categoryName: item.categoryName,
      operatorId: request.operatorId,
      actualWeight: item.actualWeight,
      recyclableWeight,
      nonRecyclableWeight,
      centerId: center?._id,
      centerName: center?.name,
      notes,
      status: "PROCESSED",
    });
  } catch (error) {
    // The unique index stopped a second click or a second browser tab
    if (error.code === 11000) {
      throw new HttpError(409, "ALREADY_PROCESSED", `${item.categoryName} was already recorded. Reload the page.`);
    }
    throw error;
  }
  return requestService.getOne(owner, requestId);
}

async function complete(owner, requestId) {
  const request = await requestService.getOne(owner, requestId);
  const processedIds = request.recyclingRecords
    .filter((record) => record.status === "PROCESSED")
    .map((record) => record.categoryId.toString());

  // A category with 0 kg has nothing to sort, so it needs no record
  const pending = request.items.filter(
    (item) => item.actualWeight > 0 && !processedIds.includes(item.categoryId.toString())
  );
  // In any other status, requestService.complete gives the right error
  if (request.status === "PAID" && pending.length > 0) {
    const names = pending.map((item) => item.categoryName).join(", ");
    throw new HttpError(409, "NOT_PROCESSED", `Record the recycling of these categories first: ${names}`);
  }
  return requestService.complete(owner, requestId);
}

export const recyclingService = { list, record, complete };
