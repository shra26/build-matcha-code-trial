import { HydraDBClient } from "@hydra_db/node"
import type { EchoEvent } from "./types"

const hydra = new HydraDBClient({ token: process.env.HYDRA_API_KEY })
const TENANT_ID = process.env.HYDRA_TENANT_ID ?? "demo-user-1"

export async function remember(userId: string, event: EchoEvent): Promise<void> {
  await hydra.upload.addMemory({
    memories: [{
      text: event.content,
      infer: event.type === "user_message",
      user_name: userId,
      document_metadata: JSON.stringify({ event_type: event.type, timestamp: event.timestamp }),
    }],
    tenant_id: TENANT_ID,
    sub_tenant_id: userId,
  })
}

export async function recall(userId: string, query: string, limit: number = 10): Promise<EchoEvent[]> {
  try {
    const result = await hydra.recall.recallPreferences({
      query,
      tenant_id: TENANT_ID,
      sub_tenant_id: userId,
    })

    const res = result as unknown as { chunks?: Array<{ chunk_content?: string; text?: string; document_metadata?: string }> }
    const items = res.chunks ?? []

    return items.slice(0, limit).map((item) => {
      const raw = item.chunk_content ?? item.text ?? ""

      let timestamp = Date.now()
      try {
        const meta = JSON.parse(item.document_metadata ?? "{}")
        if (meta.timestamp) timestamp = meta.timestamp
      } catch {}

      let type: EchoEvent["type"] = "user_message"
      let content = raw
      try {
        const meta = JSON.parse(item.document_metadata ?? "{}")
        if (meta.event_type) {
          type = meta.event_type as EchoEvent["type"]
          content = raw
        } else {
          const match = raw.match(/^\[(\w+)\] (.+)$/)
          if (match) { type = match[1] as EchoEvent["type"]; content = match[2] }
        }
      } catch {
        const match = raw.match(/^\[(\w+)\] (.+)$/)
        if (match) { type = match[1] as EchoEvent["type"]; content = match[2] }
      }

      return { type, content, timestamp, userId }
    })
  } catch {
    return []
  }
}
