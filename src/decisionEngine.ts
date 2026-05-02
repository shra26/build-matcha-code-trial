import type { EchoEvent } from "./types"
import { chat } from "./llm"

export function hoursSince(timestamp: number): number {
  return (Date.now() - timestamp) / (1000 * 60 * 60)
}

export async function shouldSendVideo(
  message: string,
  context: EchoEvent[],
  hoursSinceLastVideo: number,
): Promise<{ send: boolean; prompt?: string }> {
  const scoreReply = await chat([
    {
      role: "system",
      content: "Score this message for emotional weight 0-10. Reply with ONLY a single integer, nothing else.",
    },
    {
      role: "user",
      content: message,
    },
  ])

  const score = parseInt(scoreReply.trim(), 10)

  if (isNaN(score)) {
    return { send: false }
  }

  const threshold = hoursSinceLastVideo > 72 ? 5 : 8

  if (score < threshold) {
    return { send: false }
  }

  const memorySummary = context
    .slice(0, 3)
    .map((e) => e.content)
    .join(". ")

  const videoPrompt = await chat([
    {
      role: "system",
      content:
        "You write short evocative video prompts for a 5-second clip. Reference what the user shared specifically. Output ONLY the prompt, max 30 words, no em dashes, no quotes.",
    },
    {
      role: "user",
      content: `User just said: "${message}". They remember: ${memorySummary}. Write the video prompt.`,
    },
  ])

  return { send: true, prompt: videoPrompt.trim() }
}
