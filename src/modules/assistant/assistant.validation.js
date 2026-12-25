import { z } from "zod";

// The first two numbers are also in bingo-client/lib/assistant.js: change both.
const MAX_QUESTION_LENGTH = 500;
const MAX_MESSAGES = 9;
const MAX_ANSWER_LENGTH = 4000;

const message = z.discriminatedUnion("role", [
  z.object({
    role: z.literal("user"),
    text: z
      .string()
      .trim()
      .min(1, "Write a message first")
      .max(MAX_QUESTION_LENGTH, `Use at most ${MAX_QUESTION_LENGTH} characters`),
  }),
  z.object({
    role: z.literal("assistant"),
    // An earlier answer, only needed as context. A long one is cut, not refused.
    text: z.string().trim().min(1).transform((text) => text.slice(0, MAX_ANSWER_LENGTH)),
  }),
]);

// question, answer, question, ... so the first and the last message are from the user
const takesTurns = (messages) =>
  messages.length % 2 === 1 &&
  messages.every(({ role }, index) => role === (index % 2 === 0 ? "user" : "assistant"));

// No system role here, so the browser cannot send its own instructions as ours
export const chatSchema = z.object({
  messages: z
    .array(message)
    .min(1)
    .max(MAX_MESSAGES)
    .refine(takesTurns, "Questions and answers must take turns, and the last one is a question"),
});
