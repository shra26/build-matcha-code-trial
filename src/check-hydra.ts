import { recall } from "./memory"

const userId = process.argv[2] ?? "+1234567890"

console.log(`Querying HydraDB for userId: ${userId}\n`)

const events = await recall(userId, "recent conversations", 20)

if (events.length === 0) {
  console.log("No events found — HydraDB may be empty or key is invalid.")
} else {
  console.log(`Found ${events.length} events:\n`)
  for (const e of events) {
    const ts = new Date(e.timestamp).toISOString()
    console.log(`[${ts}] ${e.type}: ${e.content}`)
  }
}
