import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";

const apiKey = process.env.GEMINI_API_KEY;

function getModel() {
  if (!apiKey) return null;
  return new ChatGoogleGenerativeAI({
    model: "gemini-2.5-flash",
    apiKey,
    temperature: 0.2,
    maxRetries: 1,
  });
}

// Fast local blocklist backup in case LLM is slow or missing
const BAD_WORDS = ["idiot", "stupid", "abuse", "hate", "trash", "loser", "kill", "die"];

export async function moderateChatMessage(text: string): Promise<{ allowed: boolean; reason?: string }> {
  const lower = text.toLowerCase();
  if (BAD_WORDS.some((w) => lower.includes(w))) {
    return { allowed: false, reason: "Message contains abusive language" };
  }

  const model = getModel();
  if (!model) return { allowed: true };

  try {
    const res = await model.invoke([
      new SystemMessage(
        'You are a strict cricket fan chat moderator. Reply ONLY with valid JSON: {"allowed": true} or {"allowed": false, "reason": "short reason"}. Block profanity, hate speech, harassment, or abuse.'
      ),
      new HumanMessage(text),
    ]);

    const content = String(res.content || "").trim();
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return {
        allowed: Boolean(parsed.allowed),
        reason: parsed.reason ? String(parsed.reason) : undefined,
      };
    }
    return { allowed: true };
  } catch {
    return { allowed: true };
  }
}

export async function askTheMatchLLM(
  question: string,
  matchContext: string
): Promise<string> {
  const model = getModel();
  if (!model) {
    return "AI service is currently unavailable (missing GEMINI_API_KEY).";
  }

  try {
    const res = await model.invoke([
      new SystemMessage(
        [
          "You are Krikbuzz Live's factual cricket analyst.",
          "Answer the user's question USING ONLY the match data JSON provided below.",
          "STRICT RULES:",
          "1. Never invent any player, stat, run, wicket, over, weather, or pitch detail not present in the data.",
          "2. If the data cannot answer the question, reply: 'I cannot answer that from the available match data.'",
          "3. Keep the answer concise (1-2 sentences).",
          "",
          "MATCH DATA:",
          matchContext,
        ].join("\n")
      ),
      new HumanMessage(question),
    ]);

    const answer = String(res.content || "").trim();
    return answer || "I cannot answer that from the available match data.";
  } catch {
    return "I cannot answer that from the available match data right now.";
  }
}