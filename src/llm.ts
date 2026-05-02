type Role = "system" | "user" | "assistant"

export interface Message {
  role: Role
  content: string
}

export async function chat(messages: Message[]): Promise<string> {
  const response = await fetch("https://api.gmi-serving.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.GMI_API_KEY}`,
    },
    body: JSON.stringify({
      model: "zai-org/GLM-4.7-Flash",
      messages,
      max_tokens: 300,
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
