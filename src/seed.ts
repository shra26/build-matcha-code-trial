import { remember } from "./memory"
import type { EchoEvent } from "./types"

const userId = process.env.DEMO_USER_ID ?? "+1234567890"
const now = Date.now()
const DAY = 86400000

const seedEvents: EchoEvent[] = [
  { type: "user_message", content: "Had a rough deploy at work this week, the build kept failing. Ready to throw my laptop out the window.", timestamp: now - 7 * DAY },
  { type: "assistant_message", content: "That sounds like a week. Stack traces or just vibes?", timestamp: now - 7 * DAY + 5000 },
  { type: "user_message", content: "I miss my mom. Haven't called her in a while. Keep meaning to.", timestamp: now - 4 * DAY },
  { type: "assistant_message", content: "That one's easy to fix. She'd probably love hearing from you.", timestamp: now - 4 * DAY + 5000 },
  { type: "user_message", content: "Trying to learn matcha brewing. My last attempt was so bitter I almost poured it down the drain.", timestamp: now - 2 * DAY },
  { type: "assistant_message", content: "Too hot water or over-whisked, probably. 70-75C is the sweet spot.", timestamp: now - 2 * DAY + 5000 },
  { type: "emotional_signal", content: "User mentioned missing mom (score: 8)", timestamp: now - 4 * DAY },
]

async function seed() {
  console.log(`Seeding memory for ${userId}...`)
  for (const event of seedEvents) {
    await remember(userId, event)
  }
  console.log(`Seeded ${seedEvents.length} events.`)
}

seed().catch(console.error)
