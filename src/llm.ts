type Role = "system" | "user" | "assistant"

export interface Message {
  role: Role
  content: string
}

export async function chat(messages: Message[], maxTokens = 300): Promise<string> {
  const response = await fetch("https://api.gmi-serving.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.GMI_API_KEY}`,
    },
    body: JSON.stringify({
      model: "deepseek-ai/DeepSeek-V3.2",
      messages,
      max_tokens: maxTokens,
      temperature: 0.8,
    }),
  })

  if (!response.ok) {
    const body = await response.text()
    throw new Error(`LLM request failed with status ${response.status}: ${body}`)
  }

  const data = await response.json()
  return data.choices[0].message.content as string
}
