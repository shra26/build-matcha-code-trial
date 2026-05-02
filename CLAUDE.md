# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

**Echoes** — AI friend that lives in iMessage, remembers everything via HydraDB, and occasionally sends a PixVerse-generated video tied to shared memory. Built for the Build Matcha & Code hackathon at GMI Cloud, San Francisco.

## Commands

```bash
bun install          # Install dependencies
bun run src/index.ts # Start the bot
bun run src/seed.ts  # Pre-seed demo memory (run before judging)
```

## Sponsor stack (all 4 must be used)

| Sponsor | Role |
|---|---|
| **GMI Cloud** | LLM inference (`zai-org/GLM-4.7-Flash`) + PixVerse video routing |
| **PixVerse** | Video generation via GMI Cloud (`pixverse/v4`) |
| **HydraDB** | Persistent user memory, no embedding pipeline needed |
| **Photon Spectrum** | iMessage/SMS/RCS delivery (hosted gRPC, NOT imessage-kit) |

## Architecture

```
iPhone → Photon Spectrum (webhook) → Agent Service (Bun/TypeScript)
                                          ├── HydraDB (retrieve context)
                                          ├── GMI Cloud LLM (generate reply)
                                          ├── Decision engine (score emotion 0-10)
                                          └── PixVerse via GMI (async video, 20-60s)
```

On every incoming message:
1. Retrieve last N interactions from HydraDB
2. Build prompt with context + new message
3. Call GMI Cloud LLM, send text reply immediately
4. Score emotional weight (0-10 via LLM). If score >= threshold AND cooldown passed, generate PixVerse video async, send as follow-up when ready

## File layout

```
src/
  index.ts          # Spectrum bot entry, main message handler
  llm.ts            # GMI Cloud OpenAI-compatible chat client
  memory.ts         # HydraDB wrapper (store/recall per userId)
  memory-fallback.ts# SQLite fallback if HydraDB key not issued
  video.ts          # PixVerse generation + polling via GMI Cloud
  decisionEngine.ts # shouldSendVideo(): emotion score + cooldown logic
  prompts.ts        # ECHOES_SYSTEM_PROMPT (personality)
  types.ts
  seed.ts           # Pre-populate demo memory before judging
.env                # GMI_API_KEY, HYDRA_API_KEY, PHOTON_API_KEY
```

## Key implementation notes

### GMI Cloud
- Base URL: `https://api.gmi-serving.com/v1`
- Auth: `Authorization: Bearer $GMI_API_KEY`
- OpenAI-compatible shape
- Run `GET /v1/models` first to confirm exact model IDs before hardcoding
- Default model: `zai-org/GLM-4.7-Flash` (fast, cheap). Upgrade to `zai-org/GLM-5` only if quality matters more than speed

### HydraDB
- Docs: docs.hydradb.com
- Fallback to `src/memory-fallback.ts` (SQLite + keyword match) if API key not issued by 11:30 AM

### Photon Spectrum
- Use `Spectrum` (hosted gRPC), never `imessage-kit` (requires Mac Full Disk Access, fragile)
- Docs: docs.photon.codes

### Video decision threshold
- Score emotion 0-10 via separate LLM call (reply must be a single integer)
- Threshold: 8 normally, drops to 5 if >72h since last video sent
- Fire-and-forget: text reply first, video arrives 30-60s later as surprise follow-up

### HydraDB event types

| type | when |
|---|---|
| `user_message` | every incoming text |
| `assistant_message` | every reply sent |
| `extracted_fact` | LLM identifies durable fact |
| `video_sent` | each video generation (used for cooldown) |
| `emotional_signal` | emotion score >= 7 |

## Prompts

`ECHOES_SYSTEM_PROMPT` key rules:
- Short messages, plain text only (no markdown, no emojis unless user uses them first)
- No em dashes ever. Use commas, colons, or parentheses instead.
- Reference past conversations naturally ("Last Tuesday you said..." not "Based on our previous interactions...")
- Never start with "I'm sorry to hear that", never offer unsolicited advice, never end every reply with a question
- Use user's name once shared

## Demo pre-flight (1:15-1:30 PM)

Pre-seed with these 3 messages before judging:
1. "Had a rough deploy at work this week, the build kept failing"
2. "I miss my mom, haven't called her in a while"
3. "Trying to learn matcha brewing, my last attempt was bitter"

Pre-generate fallback video by 1:20 PM. Cache URL. If live gen fails on stage, send cached version.
