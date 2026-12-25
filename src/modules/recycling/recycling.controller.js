import { recyclingService } from "./recycling.service.js";

// An operator reaches only the requests that are assigned to them
const assignedTo = (req) => ({ operatorId: req.user._id });

export const recyclingController = {
  async list(req, res) {
    const { items, meta } = await recyclingService.list(assignedTo(req), req.valid.query);
    res.json({ data: items, meta });
  },

  async record(req, res) {
    const { params, body } = req.valid;
    res.status(201).json({ data: await recyclingService.record(assignedTo(req), params.id, body) });
  },

  async complete(req, res) {
    res.json({ data: await recyclingService.complete(assignedTo(req), req.valid.params.id) });
  },
};
