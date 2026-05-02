import { Spectrum } from "spectrum-ts"
import { imessage } from "spectrum-ts/providers/imessage"
import { chat, type Message } from "./llm"
import { remember, recall } from "./memory"
import { generateVideo } from "./video"
import { shouldSendVideo, hoursSince } from "./decisionEngine"
import { ECHOES_SYSTEM_PROMPT } from "./prompts"

const app = await Spectrum({
  projectId: process.env.PHOTON_PROJECT_ID!,
  projectSecret: process.env.PHOTON_PROJECT_SECRET!,
  providers: [imessage.config()],
})

console.log("Echoes online")

for await (const [space, message] of app.messages) {
  if (message.content.type !== "text") continue

  const userId: string = message.sender.id
  const userText: string = message.content.text

  const context = await recall(userId, userText, 10)
  const contextLines = context
    .map(e => `[${new Date(e.timestamp).toDateString()}] ${e.type}: ${e.content}`)
    .join("\n")

  const messages: Message[] = [
    { role: "system", content: ECHOES_SYSTEM_PROMPT },
  ]
  if (contextLines.length > 0) {
    messages.push({ role: "system", content: `What you remember about this person:\n${contextLines}` })
  }
  messages.push({ role: "user", content: userText })

  const reply = await chat(messages)
  await space.send(reply)

  remember(userId, { type: "user_message", content: userText, timestamp: Date.now() }).catch(e => console.error("memory error:", e.message))
  remember(userId, { type: "assistant_message", content: reply, timestamp: Date.now() }).catch(e => console.error("memory error:", e.message))

  const videoEvents = context.filter(e => e.type === "video_sent")
  const lastVideoTs = videoEvents.length > 0 ? Math.max(...videoEvents.map(e => e.timestamp)) : 0
  const hoursSinceVideo = lastVideoTs > 0 ? hoursSince(lastVideoTs) : 999

  shouldSendVideo(userText, context, hoursSinceVideo)
    .then(async (decision) => {
      if (!decision.send || !decision.prompt) return
      const videoUrl = await generateVideo(decision.prompt)
      await space.send(videoUrl)
      await remember(userId, { type: "video_sent", content: decision.prompt, timestamp: Date.now() })
    })
    .catch(err => console.error("Video pipeline error:", err))
}
