// Vercel runs in UTC. Dhaka is always 6 hours ahead and has no summer time.
// Returns the date as "2026-12-25" and the hour as a number from 0 to 23.
export function getDhakaNow() {
  const shifted = new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString();
  return { date: shifted.slice(0, 10), hour: Number(shifted.slice(11, 13)) };
}
