import { z } from "zod";
import { findPage, ignoreCase, searchIn } from "./find-page.js";
import { HttpError } from "./http-error.js";

// Query string of every admin list: ?search=&status=&sort=&page=&limit=
export const listQuerySchema = z.object({
  search: z.string().trim().max(100).default(""),
  status: z.enum(["all", "active", "inactive"]).default("all"),
  sort: z.enum(["newest", "oldest", "name"]).default("newest"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

const sortOptions = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  name: { name: 1, _id: 1 },
};

// Categories, areas, recycling centers and operators need the same database work.
// Each module calls this once with its own model and rules.
//   label:        used in messages, like "Category not found"
//   searchFields: which fields the search box looks in
//   isUsed:       async (id) => true when other records need this item
//   baseFilter:   limits every query, operators use { role: "operator" }
//   deleteItem:   only needed when deleting is more than removing one document
export function createCrudService({
  Model,
  label,
  searchFields,
  isUsed,
  baseFilter = {},
  deleteItem = (id) => Model.findByIdAndDelete(id),
}) {
  function list({ search, status, sort, page, limit }) {
    const filter = { ...baseFilter, ...searchIn(searchFields, search) };
    if (status !== "all") filter.isActive = status === "active";

    return findPage(Model, { filter, sort: sortOptions[sort], page, limit });
  }

  // For public pages: no login, active items only
  function listActive() {
    return Model.find({ ...baseFilter, isActive: true })
      .select("-isActive -createdAt -updatedAt")
      .collation(ignoreCase)
      .sort(sortOptions.name);
  }

  function create(values) {
    return Model.create(values);
  }

  async function update(id, values) {
    const item = await Model.findOneAndUpdate({ _id: id, ...baseFilter }, values, {
      returnDocument: "after",
      runValidators: true,
    });
    if (!item) throw new HttpError(404, "NOT_FOUND", `${label} not found`);
    return item;
  }

  async function remove(id) {
    const item = await Model.exists({ _id: id, ...baseFilter });
    if (!item) throw new HttpError(404, "NOT_FOUND", `${label} not found`);
    if (await isUsed(id)) {
      throw new HttpError(
        409,
        "IN_USE",
        `This ${label.toLowerCase()} is already used in collection records, so it cannot be deleted. Deactivate it instead.`
      );
    }
    await deleteItem(id);
  }

  return { list, listActive, create, update, remove };
}
