const BASE = "https://console.gmicloud.ai/api/v1/ie/requestqueue/apikey"

async function pollForVideo(requestId: string): Promise<string> {
  const maxAttempts = 40
  const delayMs = 3000

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    await new Promise<void>((resolve) => setTimeout(resolve, delayMs))

    const response = await fetch(`${BASE}/requests/${requestId}`, {
      headers: {
        Authorization: `Bearer ${process.env.GMI_API_KEY}`,
      },
    })

    if (!response.ok) {
      const body = await response.text()
      throw new Error(`Video poll failed with status ${response.status}: ${body}`)
    }

    const data = await response.json()

    if (data.status === "success") {
      return data.outcome.media_urls[0].url as string
    }

    if (data.status === "failed") {
      throw new Error(`Video generation failed: ${JSON.stringify(data)}`)
    }
  }

  throw new Error("Video generation timeout after 120s")
}

export async function generateVideo(prompt: string): Promise<string> {
  const response = await fetch(`${BASE}/requests`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.GMI_API_KEY}`,
    },
    body: JSON.stringify({
      model: "pixverse-v5.6-t2v",
      payload: {
        prompt,
        negative_prompt: "blurry, low quality, distorted, disgusting, gross, disturbing, dark, violent, scary, ugly, unsettling",
        duration: "5",
        aspect_ratio: "16:9",
        quality: "1080p",
        style: "realistic",
        thinking_type: "auto",
        generate_audio_switch: true,
        generate_multi_clip_switch: false,
      },
    }),
  })

  if (!response.ok) {
    const body = await response.text()
    throw new Error(`Video generation failed with status ${response.status}: ${body}`)
  }

  const data = await response.json()
  const requestId = (data.request_id ?? data.id) as string

  return pollForVideo(requestId)
}
