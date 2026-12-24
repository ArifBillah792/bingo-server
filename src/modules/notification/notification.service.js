import { findPage } from "../../lib/find-page.js";
import { HttpError } from "../../lib/http-error.js";
import { Notification } from "./notification.model.js";

// Every query has the userId from the token, so users reach only their own notifications

async function list(userId, { page, limit }) {
  const { items, meta } = await findPage(Notification, {
    filter: { userId },
    sort: { createdAt: -1, _id: -1 },
    page,
    limit,
  });
  const unread = await Notification.countDocuments({ userId, isRead: false });
  return { items, meta: { ...meta, unread } };
}

async function markRead(userId, id) {
  const notification = await Notification.findOneAndUpdate(
    { _id: id, userId },
    { isRead: true },
    { returnDocument: "after" }
  );
  if (!notification) throw new HttpError(404, "NOT_FOUND", "Notification not found");
  return notification;
}

async function markAllRead(userId) {
  const { modifiedCount } = await Notification.updateMany(
    { userId, isRead: false },
    { isRead: true }
  );
  return { updated: modifiedCount };
}

export const notificationService = { list, markRead, markAllRead };
