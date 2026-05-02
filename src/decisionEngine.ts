import type { EchoEvent } from "./types"
import { chat } from "./llm"

export function hoursSince(timestamp: number): number {
  return (Date.now() - timestamp) / (1000 * 60 * 60)
}

export async function shouldSendVideo(
  message: string,
  context: EchoEvent[],
  hoursSinceLastVideo: number,
  botReply?: string,
  preComputedScore?: number,
): Promise<{ send: boolean; prompt?: string }> {
  const explicitRequest = /\b(send|make|generate|create|show)\b.{0,20}\bvideo\b|\bvideo\b.{0,20}\bplease\b/i.test(message)
    || /\bi (want|need|would love).{0,20}\bvideo\b/i.test(message)

  if (!explicitRequest) {
    let score: number
    if (preComputedScore !== undefined) {
      score = preComputedScore
    } else {
      const scoreReply = await chat([
        {
          role: "system",
          content: "Score this message for emotional weight 0-10. Reply with ONLY a single integer, nothing else.",
        },
        {
          role: "user",
          content: message,
        },
      ], 5)
      score = parseInt(scoreReply.trim(), 10)
    }

    if (isNaN(score)) return { send: false }

    const threshold = hoursSinceLastVideo > 72 ? 5 : 8
    if (score < threshold) return { send: false }
  }

  const memorySummary = context
    .slice(0, 5)
    .map((e) => e.content)
    .join(". ")

  const replyContext = botReply ? `\nThe reply sent was: "${botReply}".` : ""

  const videoPrompt = await chat([
    {
      role: "system",
      content:
        "You write realistic 5-second video prompts for PixVerse. Ground every prompt in real-world physics: things sit on surfaces, liquids flow naturally, light behaves correctly. Weave in a matcha theme naturally: matcha tea being poured into a ceramic bowl, green foam forming, a bamboo whisk in motion, steam rising from a cup, a quiet tea ceremony moment. Match the emotional tone: calm is calm, warm is warm, joyful is joyful. Be specific and visual. Never describe impossible physics, floating objects, or surreal imagery. Never describe a person at a computer. Output ONLY the prompt, max 30 words, no em dashes, no quotes.",
    },
    {
      role: "user",
      content: `User said: "${message}".${replyContext} Their recent history: ${memorySummary}. Write a video prompt that fits this exact moment.`,
    },
  ])

  return { send: true, prompt: videoPrompt.trim() }
}
