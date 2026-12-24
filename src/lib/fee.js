// Sum of weight × saved price. weightField is "estimatedWeight" or "actualWeight".
// Both numbers have at most 2 decimals, so we multiply whole numbers.
// This avoids small errors like 0.1 + 0.2 = 0.30000000000000004.
export function calculateFee(items, weightField) {
  const total = items.reduce(
    (sum, item) => sum + Math.round(item[weightField] * 100) * Math.round(item.unitPrice * 100),
    0
  );
  return Math.round(total / 100) / 100;
}
