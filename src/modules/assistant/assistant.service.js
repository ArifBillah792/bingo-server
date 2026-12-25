import { askGemini } from "../../lib/gemini.js";
import { areaService } from "../area/area.service.js";
import { categoryService } from "../category/category.service.js";
import { buildInstruction } from "./assistant.instruction.js";

export const assistantService = {
  async answer(messages) {
    // Read again for every question, so a price changed by the admin is used at once
    const [categories, areas] = await Promise.all([
      categoryService.listActive(),
      areaService.listActive(),
    ]);
    const question = messages.at(-1).text;
    return askGemini({ instruction: buildInstruction({ categories, areas, question }), messages });
  },
};
