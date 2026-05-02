# Echoes

An AI friend that lives in your iMessage. It remembers everything you share, responds like someone who actually knows you, and occasionally sends a short anime video tied to a real moment from your conversation.

Built for the **Build Matcha & Code** hackathon at GMI Cloud, San Francisco.

---

## What it does

- Receives iMessages via Photon Spectrum
- Replies as a close, observant friend (not an assistant)
- Remembers past conversations semantically via HydraDB
- Scores emotional weight of each message (0-10) in parallel with the main reply
- Generates a PixVerse anime video when a moment warrants it, sent as a follow-up surprise

---

## Architecture

```
iPhone
  |
  | iMessage
  v
Photon Spectrum (hosted gRPC)
  |
  v
Echoes Agent (Bun / TypeScript)
  |
  +---> HydraDB recall (semantic memory lookup)
  |         |
  |         v
  |     older conversation turns + extracted facts
  |
  +---> In-memory turn buffer (last 6 turns, bridges HydraDB ingestion lag)
  |
  +---> GMI Cloud LLM  <----- DeepSeek-V3.2
  |     + emotion scorer        (parallel, max_tokens=5)
  |
  +---> Text reply sent immediately via Spectrum
  |
  +---> Decision engine (score >= threshold AND cooldown passed?)
            |
            yes
            v
        GMI Cloud PixVerse (pixverse-v5.6-t2v)
            |
            v  (async, 30-60s)
        Video URL sent as follow-up iMessage
            |
            v
        HydraDB (persist user_message, assistant_message, video_sent)
```

### Memory layers

| Layer | What it stores | Latency |
|---|---|---|
| In-memory Map | Last 6 turn pairs per user | Instant |
| HydraDB | All messages, extracted facts, emotional signals | ~5-15s ingestion lag |

On each message, both layers are combined: HydraDB supplies older conversation history and long-term facts; the in-memory buffer supplies the most recent turns as real `user`/`assistant` role pairs.

### Video decision logic

```
Incoming message
  |
  +-- explicit request? ("send me a video", "make a video") --> generate
  |
  +-- emotion score >= threshold?
        threshold = 8 normally
        threshold = 5 if >72h since last video
              |
              yes --> generate PixVerse video with matcha + anime theme
              no  --> no video
```

---

## Stack

| Sponsor | Role |
|---|---|
| **GMI Cloud** | LLM inference (DeepSeek-V3.2) + PixVerse video routing |
| **PixVerse** | Anime video generation via GMI Cloud (`pixverse-v5.6-t2v`) |
| **HydraDB** | Persistent semantic memory, no embedding pipeline needed |
| **Photon Spectrum** | iMessage / SMS / RCS delivery (hosted gRPC) |

Runtime: **Bun + TypeScript**

---

## File layout

```
src/
  index.ts            main message loop
  llm.ts              GMI Cloud chat client (OpenAI-compatible)
  memory.ts           HydraDB wrapper (store + semantic recall)
  memory-fallback.ts  SQLite fallback (keyword match, no API key needed)
  video.ts            PixVerse generation + polling via GMI Cloud
  decisionEngine.ts   emotion scoring + video trigger logic
  prompts.ts          Echoes system prompt
  types.ts            EchoEvent type
  seed.ts             pre-populate demo memory before judging
  check-hydra.ts      verify HydraDB is receiving writes
```

---

## Setup

```bash
bun install
cp .env.example .env   # fill in keys
bun run src/seed.ts    # pre-seed demo memory
bun run src/index.ts   # start the bot
```

### Required env vars

```
GMI_API_KEY
HYDRA_API_KEY
HYDRA_TENANT_ID
PHOTON_PROJECT_ID
PHOTON_PROJECT_SECRET
```

---

## Personality

Echoes is not an assistant. It is a presence. Short messages, plain text, no markdown. It notices small things and remembers them. It never opens with "I'm sorry to hear that" and never ends every reply with a question. It references the past the way a friend would, not a database.
