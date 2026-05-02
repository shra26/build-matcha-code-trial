import { Database } from "bun:sqlite"
import type { EchoEvent } from "./types"

const db = new Database("echoes.sqlite")

db.run(`
  CREATE TABLE IF NOT EXISTS events (
    userId TEXT,
    type TEXT,
    content TEXT,
    timestamp INTEGER
  )
`)

const insertStmt = db.prepare(
  "INSERT INTO events (userId, type, content, timestamp) VALUES (?, ?, ?, ?)"
)

const selectStmt = db.prepare(
  "SELECT * FROM events WHERE userId = ? ORDER BY timestamp DESC LIMIT ?"
)

export async function remember(userId: string, event: EchoEvent): Promise<void> {
  insertStmt.run(userId, event.type, event.content, event.timestamp)
}

export async function recall(
  userId: string,
  _query: string,
  limit: number = 10
): Promise<EchoEvent[]> {
  const rows = selectStmt.all(userId, limit) as Array<{
    userId: string
    type: string
    content: string
    timestamp: number
  }>

  return rows.map((row) => ({
    type: row.type as EchoEvent["type"],
    content: row.content,
    timestamp: row.timestamp,
    userId: row.userId,
  }))
}
