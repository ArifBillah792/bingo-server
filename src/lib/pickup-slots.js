import { getDhakaNow } from "./dhaka-time.js";

// endHour uses the 24-hour clock: 15 means 3 PM
const slots = [
  { name: "9 AM - 12 PM", endHour: 12 },
  { name: "12 PM - 3 PM", endHour: 15 },
  { name: "3 PM - 6 PM", endHour: 18 },
];

export const PICKUP_SLOTS = slots.map((slot) => slot.name);

// True when the slot has already ended in Dhaka. date looks like "2026-12-25",
// so comparing two dates as text gives the right order.
export function isSlotOver(date, slotName) {
  const now = getDhakaNow();
  if (date !== now.date) return date < now.date;
  return now.hour >= slots.find((slot) => slot.name === slotName).endHour;
}
