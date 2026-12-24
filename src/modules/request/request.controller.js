import { requestService } from "./request.service.js";

// A customer reaches only their own requests
const ownedBy = (req) => ({ customerId: req.user._id });

export const customerRequestController = {
  async create(req, res) {
    res.status(201).json({ data: await requestService.create(req.user, req.valid.body) });
  },

  async list(req, res) {
    const { items, meta } = await requestService.list(
      ownedBy(req),
      ["requestNumber"],
      req.valid.query
    );
    res.json({ data: items, meta });
  },

  async getOne(req, res) {
    res.json({ data: await requestService.getOne(ownedBy(req), req.valid.params.id) });
  },

  async cancel(req, res) {
    res.json({ data: await requestService.cancel(ownedBy(req), req.valid.params.id, "customer") });
  },
};

// An operator reaches only the requests that are assigned to them now
const assignedTo = (req) => ({ operatorId: req.user._id });

export const operatorRequestController = {
  async list(req, res) {
    const { items, meta } = await requestService.list(
      assignedTo(req),
      ["requestNumber", "customer.name", "pickup.address"],
      req.valid.query
    );
    res.json({ data: items, meta });
  },

  async getOne(req, res) {
    res.json({ data: await requestService.getOne(assignedTo(req), req.valid.params.id) });
  },

  async schedule(req, res) {
    const { params, body } = req.valid;
    res.json({ data: await requestService.schedule(assignedTo(req), params.id, body) });
  },

  async collect(req, res) {
    const { params, body } = req.valid;
    res.json({ data: await requestService.collect(assignedTo(req), params.id, body) });
  },

  async confirmFee(req, res) {
    res.json({ data: await requestService.confirmFee(assignedTo(req), req.valid.params.id) });
  },
};

// {} means no limit: an admin reaches every request
export const adminRequestController = {
  async list(req, res) {
    const { items, meta } = await requestService.list(
      {},
      ["requestNumber", "customer.name"],
      req.valid.query
    );
    res.json({ data: items, meta });
  },

  async getOne(req, res) {
    res.json({ data: await requestService.getOne({}, req.valid.params.id) });
  },

  async approve(req, res) {
    const { params, body } = req.valid;
    res.json({ data: await requestService.approve(params.id, body.operatorId) });
  },

  async reassign(req, res) {
    const { params, body } = req.valid;
    res.json({ data: await requestService.reassign(params.id, body.operatorId) });
  },

  async reject(req, res) {
    const { params, body } = req.valid;
    res.json({ data: await requestService.reject(params.id, body.reason) });
  },

  async cancel(req, res) {
    res.json({ data: await requestService.cancel({}, req.valid.params.id, "admin") });
  },
};
