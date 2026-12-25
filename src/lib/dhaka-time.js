// Vercel runs in UTC. Dhaka is always 6 hours ahead and has no summer time.
// Returns the date as "2026-12-25" and the hour as a number from 0 to 23.
export function getDhakaNow() {
  const shifted = new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString();
  return { date: shifted.slice(0, 10), hour: Number(shifted.slice(11, 13)) };
}

// The last months in Dhaka time, oldest first and this month last.
// In December 2026, getLastMonths(3) gives ["2026-10", "2026-11", "2026-12"].
export function getLastMonths(count) {
  const [year, month] = getDhakaNow().date.split("-").map(Number);
  return Array.from({ length: count }, (_, index) =>
    // Date.UTC counts months from 0, and a negative month goes back to the year before
    new Date(Date.UTC(year, month - count + index, 1)).toISOString().slice(0, 7)
  );
}
