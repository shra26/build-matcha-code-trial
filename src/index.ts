import { Spectrum } from "photon-spectrum"
import { chat, type Message } from "./llm"
import { remember, recall } from "./memory"
import { generateVideo } from "./video"
import { shouldSendVideo, hoursSince } from "./decisionEngine"
import { ECHOES_SYSTEM_PROMPT } from "./prompts"

const spectrum = Spectrum({ apiKey: process.env.PHOTON_API_KEY! })

spectrum.onMessage(async ({ space, message }) => {
  if (message.type !== "text") return

  const userId: string = message.from
  const userText: string = message.content

  // 1. Retrieve context from memory
  const context = await recall(userId, userText, 10)
  const contextLines = context
    .map(e => `[${new Date(e.timestamp).toDateString()}] ${e.type}: ${e.content}`)
    .join("\n")

  // 2. Build messages for LLM
  const messages: Message[] = [
    { role: "system", content: ECHOES_SYSTEM_PROMPT },
  ]
  if (contextLines.length > 0) {
    messages.push({ role: "system", content: `What you remember about this person:\n${contextLines}` })
  }
  messages.push({ role: "user", content: userText })

  // 3. Get LLM reply and send immediately
  const reply = await chat(messages)
  await space.send(reply)

  // 4. Store this exchange
  await remember(userId, { type: "user_message", content: userText, timestamp: Date.now() })
  await remember(userId, { type: "assistant_message", content: reply, timestamp: Date.now() })

  // 5. Find last video sent timestamp for cooldown
  const videoEvents = context.filter(e => e.type === "video_sent")
  const lastVideoTs = videoEvents.length > 0 ? Math.max(...videoEvents.map(e => e.timestamp)) : 0
  const hoursSinceVideo = lastVideoTs > 0 ? hoursSince(lastVideoTs) : 999

  // 6. Decide and fire video (fire-and-forget)
  shouldSendVideo(userText, context, hoursSinceVideo)
    .then(async (decision) => {
      if (!decision.send || !decision.prompt) return
      const videoUrl = await generateVideo(decision.prompt)
      await space.send({ files: [videoUrl] })
      await remember(userId, { type: "video_sent", content: decision.prompt, timestamp: Date.now() })
    })
    .catch(err => console.error("Video pipeline error:", err))
})

console.log("Echoes online")
