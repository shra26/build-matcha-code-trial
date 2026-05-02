import HydraClient from "@hydradb/sdk"
import type { EchoEvent } from "./types"

const hydra = new HydraClient({ apiKey: process.env.HYDRA_API_KEY })

export async function remember(userId: string, event: EchoEvent): Promise<void> {
  const storeId = `user:${userId}`
  await hydra.store({ storeId, event })
}

export async function recall(
  userId: string,
  query: string,
  limit: number = 10
): Promise<EchoEvent[]> {
  const storeId = `user:${userId}`
  const results = await hydra.retrieve({ storeId, query, limit })
  return results as EchoEvent[]
}
