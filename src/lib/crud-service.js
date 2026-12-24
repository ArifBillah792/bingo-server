import { z } from "zod";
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

// strength: 2 means capital and small letters count as the same
export const ignoreCase = { locale: "en", strength: 2 };

// Categories, areas and recycling centers all need the same database work.
// Each module calls this once with its own model and rules.
//   label:        used in messages, like "Category not found"
//   searchFields: which fields the search box looks in
//   isUsed:       async (id) => true when other records need this item
export function createCrudService({ Model, label, searchFields, isUsed }) {
  async function list({ search, status, sort, page, limit }) {
    const filter = {};
    if (status !== "all") filter.isActive = status === "active";
    if (search) {
      // Put \ before special characters, so "(" is searched as plain text
      const pattern = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = searchFields.map((field) => ({
        [field]: { $regex: pattern, $options: "i" },
      }));
    }

    const total = await Model.countDocuments(filter);
    const totalPages = Math.max(1, Math.ceil(total / limit));
    // If the last item of the last page was deleted, show the page before it
    const currentPage = Math.min(page, totalPages);

    const items = await Model.find(filter)
      .collation(ignoreCase)
      .sort(sortOptions[sort])
      .skip((currentPage - 1) * limit)
      .limit(limit);

    return { items, meta: { page: currentPage, limit, total, totalPages } };
  }

  // For public pages: no login, active items only
  function listActive() {
    return Model.find({ isActive: true })
      .select("-isActive -createdAt -updatedAt")
      .collation(ignoreCase)
      .sort(sortOptions.name);
  }

  function create(values) {
    return Model.create(values);
  }

  async function update(id, values) {
    const item = await Model.findByIdAndUpdate(id, values, {
      returnDocument: "after",
      runValidators: true,
    });
    if (!item) throw new HttpError(404, "NOT_FOUND", `${label} not found`);
    return item;
  }

  async function remove(id) {
    if (await isUsed(id)) {
      throw new HttpError(
        409,
        "IN_USE",
        `This ${label.toLowerCase()} is already used in collection records, so it cannot be deleted. Deactivate it instead.`
      );
    }
    const item = await Model.findByIdAndDelete(id);
    if (!item) throw new HttpError(404, "NOT_FOUND", `${label} not found`);
  }

  return { list, listActive, create, update, remove };
}
