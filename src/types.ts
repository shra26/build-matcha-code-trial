export type EventType =
  | "user_message"
  | "assistant_message"
  | "extracted_fact"
  | "video_sent"
  | "emotional_signal"

export interface EchoEvent {
  type: EventType
  content: string
  timestamp: number
  userId?: string
}
