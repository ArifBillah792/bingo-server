// Reads the checked request, calls the service and sends the response.
// Express 5 passes errors from async functions to the error handler.
export function createCrudController(service) {
  return {
    async list(req, res) {
      const { items, meta } = await service.list(req.valid.query);
      res.json({ data: items, meta });
    },

    async listActive(req, res) {
      res.json({ data: await service.listActive() });
    },

    async create(req, res) {
      res.status(201).json({ data: await service.create(req.valid.body) });
    },

    async update(req, res) {
      const { params, body } = req.valid;
      res.json({ data: await service.update(params.id, body) });
    },

    async remove(req, res) {
      await service.remove(req.valid.params.id);
      res.json({ data: null });
    },
  };
}
