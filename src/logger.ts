import { appendFileSync } from "fs"

const LOG_FILE = "echoes.log"

function ts(): string {
  return new Date().toISOString()
}

function write(line: string): void {
  const out = `[${ts()}] ${line}\n`
  process.stdout.write(out)
  appendFileSync(LOG_FILE, out, { mode: 0o600 })
}

export const log = {
  info: (msg: string) => write(`INFO  ${msg}`),
  error: (msg: string) => write(`ERROR ${msg}`),
  prompt: (userId: string, messages: Array<{ role: string; content: string }>) => {
    write(`PROMPT for ${userId}:`)
    for (const m of messages) {
      const preview = m.content.length > 300 ? m.content.slice(0, 300) + "..." : m.content
      write(`  [${m.role}] ${preview}`)
    }
  },
  reply: (userId: string, text: string) => write(`REPLY to ${userId}: ${text}`),
  video: (userId: string, prompt: string) => write(`VIDEO for ${userId}: "${prompt}"`),
}
