import { HydraDBClient } from "@hydra_db/node"
import type { EchoEvent } from "./types"

const hydra = new HydraDBClient({ token: process.env.HYDRA_API_KEY })
const TENANT_ID = process.env.HYDRA_TENANT_ID ?? "demo-user-1"

export async function remember(userId: string, event: EchoEvent): Promise<void> {
  await hydra.upload.addMemory({
    memories: [{
      text: `[${event.type}] ${event.content}`,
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

    const res = result as unknown as { chunks?: Array<{ chunk_content?: string; text?: string }> }
    const items = res.chunks ?? []

    return items.slice(0, limit).map((item) => {
      const raw = item.chunk_content ?? item.text ?? ""
      const match = raw.match(/^\[(\w+)\] (.+)$/)
      return {
        type: (match?.[1] ?? "user_message") as EchoEvent["type"],
        content: match?.[2] ?? raw,
        timestamp: Date.now(),
        userId,
      }
    })
  } catch {
    return []
  }
}
