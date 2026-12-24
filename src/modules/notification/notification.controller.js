import { notificationService } from "./notification.service.js";

export const notificationController = {
  async list(req, res) {
    const { items, meta } = await notificationService.list(req.user._id, req.valid.query);
    res.json({ data: items, meta });
  },

  async markRead(req, res) {
    res.json({ data: await notificationService.markRead(req.user._id, req.valid.params.id) });
  },

  async markAllRead(req, res) {
    res.json({ data: await notificationService.markAllRead(req.user._id) });
  },
};
