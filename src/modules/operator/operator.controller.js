import { createCrudController } from "../../lib/crud-controller.js";
import { operatorService } from "./operator.service.js";

export const operatorController = {
  ...createCrudController(operatorService),

  // The answer never contains a password
  async setPassword(req, res) {
    await operatorService.setPassword(req.valid.params.id, req.valid.body.password);
    res.json({ data: null });
  },
};
