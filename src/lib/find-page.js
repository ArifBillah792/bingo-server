// strength: 2 means capital and small letters count as the same
export const ignoreCase = { locale: "en", strength: 2 };

// Search box: finds the text in any of these fields.
// Example: searchIn(["name", "city"], "dhaka") gives { $or: [...] }
export function searchIn(fields, search) {
  if (!search) return {};
  // Put \ before special characters, so "(" is searched as plain text
  const pattern = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return { $or: fields.map((field) => ({ [field]: { $regex: pattern, $options: "i" } })) };
}

// Loads one page of any list, plus the numbers that the pagination needs
export async function findPage(Model, { filter, sort, page, limit, select = "" }) {
  const total = await Model.countDocuments(filter);
  const totalPages = Math.max(1, Math.ceil(total / limit));
  // If the last item of the last page was deleted, show the page before it
  const currentPage = Math.min(page, totalPages);

  const items = await Model.find(filter)
    .select(select)
    .collation(ignoreCase)
    .sort(sort)
    .skip((currentPage - 1) * limit)
    .limit(limit);

  return { items, meta: { page: currentPage, limit, total, totalPages } };
}
