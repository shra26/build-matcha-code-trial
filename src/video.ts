async function pollForVideo(jobId: string): Promise<string> {
  const maxAttempts = 30
  const delayMs = 2000

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    await new Promise<void>((resolve) => setTimeout(resolve, delayMs))

    const response = await fetch(`https://api.gmi-serving.com/v1/videos/${jobId}`, {
      headers: {
        Authorization: `Bearer ${process.env.GMI_API_KEY}`,
      },
    })

    if (!response.ok) {
      const body = await response.text()
      throw new Error(`Video poll failed with status ${response.status}: ${body}`)
    }

    const data = await response.json()

    if (data.status === "completed") {
      return data.video_url as string
    }
  }

  throw new Error("Video generation timeout after 60s")
}

export async function generateVideo(prompt: string): Promise<string> {
  const response = await fetch("https://api.gmi-serving.com/v1/videos/generate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.GMI_API_KEY}`,
    },
    body: JSON.stringify({
      model: "pixverse/v4",
      prompt,
      duration: 5,
    }),
  })

  if (!response.ok) {
    const body = await response.text()
    throw new Error(`Video generation failed with status ${response.status}: ${body}`)
  }

  const data = await response.json()
  const jobId = data.id as string

  return pollForVideo(jobId)
}
