import { assistantService } from "./assistant.service.js";

export const assistantController = {
  async chat(req, res) {
    res.json({ data: { answer: await assistantService.answer(req.valid.body.messages) } });
  },
};
