import { Spectrum } from "spectrum-ts"
import { imessage } from "spectrum-ts/providers/imessage"
import { chat, type Message } from "./llm"
import { remember, recall } from "./memory"
import { generateVideo } from "./video"
import { shouldSendVideo, hoursSince } from "./decisionEngine"
import { ECHOES_SYSTEM_PROMPT } from "./prompts"
import { log } from "./logger"
import type { EchoEvent } from "./types"

const recentTurns = new Map<string, Array<{ role: "user" | "assistant"; content: string }>>()
const MAX_RECENT = 6

function getRecent(userId: string) {
  return recentTurns.get(userId) ?? []
}

function addRecent(userId: string, role: "user" | "assistant", content: string) {
  const turns = recentTurns.get(userId) ?? []
  turns.push({ role, content })
  if (turns.length > MAX_RECENT) turns.splice(0, turns.length - MAX_RECENT)
  recentTurns.set(userId, turns)
}

const app = await Spectrum({
  projectId: process.env.PHOTON_PROJECT_ID!,
  projectSecret: process.env.PHOTON_PROJECT_SECRET!,
  providers: [imessage.config()],
})

log.info("Echoes online")

for await (const [space, message] of app.messages) {
  if (message.content.type !== "text") continue

  const userId: string = message.sender.id
  const userText: string = message.content.text

  log.info(`MSG from ${userId}: ${userText}`)

  const context: EchoEvent[] = await recall(userId, userText, 8)

  const memoryFacts = context
    .filter(e => e.type === "extracted_fact" || e.type === "emotional_signal")
    .slice(0, 5)
    .map(e => e.content)
    .join(". ")

  const olderTurns = context
    .filter(e => e.type === "user_message" || e.type === "assistant_message")
    .slice(0, 6)
    .reverse()

  const messages: Message[] = [
    { role: "system", content: ECHOES_SYSTEM_PROMPT },
  ]

  if (memoryFacts.length > 0) {
    messages.push({
      role: "system",
      content: `Longer-term memory about this person:\n${memoryFacts}`,
    })
  }

  for (const turn of olderTurns) {
    messages.push({ role: turn.type === "user_message" ? "user" : "assistant", content: turn.content })
  }

  for (const turn of getRecent(userId)) {
    messages.push({ role: turn.role, content: turn.content })
  }

  messages.push({ role: "user", content: userText })

  log.prompt(userId, messages)

  const scorePromise = chat([
    { role: "system", content: "Score this message for emotional weight 0-10. Reply with ONLY a single integer, nothing else." },
    { role: "user", content: userText },
  ], 5)

  const [reply, scoreReply] = await Promise.all([chat(messages), scorePromise])
  const preComputedScore = parseInt(scoreReply.trim(), 10)

  await space.send(reply)

  log.reply(userId, reply)

  addRecent(userId, "user", userText)
  addRecent(userId, "assistant", reply)

  remember(userId, { type: "user_message", content: userText, timestamp: Date.now() }).catch(e => log.error(`memory: ${e.message}`))
  remember(userId, { type: "assistant_message", content: reply, timestamp: Date.now() }).catch(e => log.error(`memory: ${e.message}`))

  const videoEvents = context.filter(e => e.type === "video_sent")
  const lastVideoTs = videoEvents.length > 0 ? Math.max(...videoEvents.map(e => e.timestamp)) : 0
  const hoursSinceVideo = lastVideoTs > 0 ? hoursSince(lastVideoTs) : 999

  shouldSendVideo(userText, context, hoursSinceVideo, reply, isNaN(preComputedScore) ? undefined : preComputedScore)
    .then(async (decision) => {
      if (!decision.send || !decision.prompt) return
      log.video(userId, decision.prompt)
      const videoUrl = await generateVideo(decision.prompt)
      await space.send(videoUrl)
      log.info(`VIDEO sent to ${userId}: ${videoUrl}`)
      await remember(userId, { type: "video_sent", content: decision.prompt, timestamp: Date.now() })
    })
    .catch(err => log.error(`video pipeline: ${err.message}`))
}
