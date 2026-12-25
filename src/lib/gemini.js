import { GoogleGenAI } from "@google/genai";
import { HttpError } from "./http-error.js";

// All calls to the Gemini API are in this file. The key stays on the server.
// Set GEMINI_MODEL in .env to use another model.
const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

const unavailable = () =>
  new HttpError(502, "AI_UNAVAILABLE", "The assistant could not answer. Please try again.");

// Gemini calls one message a "step", and has its own names for the two sides
const stepTypes = { user: "user_input", assistant: "model_output" };

// instruction: the rules the model must follow
// messages:    the whole conversation, oldest first: [{ role, text }]
export async function askGemini({ instruction, messages }) {
  let result;
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    result = await ai.interactions.create(
      {
        model,
        system_instruction: instruction,
        input: messages.map(({ role, text }) => ({
          type: stepTypes[role],
          content: [{ type: "text", text }],
        })),
        generation_config: { max_output_tokens: 2000 },
        store: false, // Gemini does not keep the conversation, we send it every time
      },
      { timeout: 20000, maxRetries: 1 }
    );
  } catch (error) {
    // Not the whole error, because it can contain the request
    console.error("Gemini request failed:", model, error.name, error.status);
    if (error.status === 429) {
      throw new HttpError(503, "AI_BUSY", "The assistant is busy right now. Please try again in a minute.");
    }
    throw unavailable();
  }

  const answer = result.output_text?.trim();
  if (!answer) {
    console.error("Gemini sent no text:", model, result.status);
    throw unavailable();
  }
  // "incomplete" means the answer reached max_output_tokens and stops in the middle
  return result.status === "incomplete" ? `${answer}…` : answer;
}
