# Deploy & Run

FraudLens has **two runnable pieces**:

1. **The web app** (Next.js) — pages, server actions, the public API.
2. **The guard server** (`src/server/guard-server.ts`) — a WebSocket server for
   realtime call audio. **It cannot run on serverless** (Vercel functions), so it's
   deployed/runs separately.

The database is **Supabase** (managed Postgres) in all cases.

---

## Option A — Everything local (simplest)

```bash
bun install
cp .env.example .env.local        # fill keys (see docs/SETUP.md → "Where to get each key")
bun run db:push && bun run db:seed
bun run db:embed                  # optional: semantic search
bun run dev:all                   # web app :3000 + guard server :3030
```

Open http://localhost:3000. Everything works locally **except real inbound phone
calls** (Twilio needs to reach you from the internet — see ngrok below).

### Local + real phone calls (ngrok)

Real Twilio calls need two public URLs pointing at your machine. Install ngrok
(`brew install ngrok` or https://ngrok.com/download), then in separate terminals:

```bash
ngrok http 3000     # tunnels the Next app   → https://AAAA.ngrok-free.app
ngrok http 3030     # tunnels the guard server → https://BBBB.ngrok-free.app
```

Set in `.env.local`:
```bash
WS_PUBLIC_URL="wss://BBBB.ngrok-free.app/twilio"
```
Then in the Twilio Console, set your number's **Voice → "A call comes in"** webhook to:
```
https://AAAA.ngrok-free.app/api/voice      (HTTP POST)
```
Restart `bun run dev:all`. Call the Twilio number → audio streams to your guard
server → the session appears at `/sessions`, and an SMS guardian alert fires if
`GUARDIAN_PHONE` is set and the call turns high-risk.

> The browser tab/mic Live Guard (and SMS alerts from it) work locally with **no
> ngrok** — only inbound Twilio calls need the tunnels.

---

## Option B — Deploy (Vercel + Render)

### 1. Database (Supabase)
Already cloud. From your machine, point `.env.local`'s `DATABASE_URL` at it and run:
```bash
bun run db:push && bun run db:seed && bun run db:embed
```

### 2. Guard server → Render (Docker)
- Push the repo to GitHub.
- Render → **New → Blueprint** → select the repo. It reads `render.yaml` and builds
  `Dockerfile.guard`.
- Set the service env vars (marked `sync:false`): `DEEPGRAM_API_KEY`, `GEMINI_API_KEY`,
  `DATABASE_URL`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER`,
  `GUARDIAN_PHONE`.
- After deploy you get a URL like `https://fraudlens-guard.onrender.com`. Render
  serves it over TLS, so your WebSocket URLs are:
  - browser: `wss://fraudlens-guard.onrender.com/listen`
  - Twilio:  `wss://fraudlens-guard.onrender.com/twilio`

(Fly.io / Railway work too — just build `Dockerfile.guard`.)

### 3. Web app → Vercel
- Vercel → **New Project** → import the repo (Next.js auto-detected, build `next build`).
- Set env vars:
  | Var | Value |
  |---|---|
  | `DATABASE_URL` | Supabase URI |
  | `GEMINI_API_KEY` | your key |
  | `NEXT_PUBLIC_GUARD_WS_URL` | `wss://fraudlens-guard.onrender.com/listen` |
  | `WS_PUBLIC_URL` | `wss://fraudlens-guard.onrender.com/twilio` |
- Deploy. You get `https://your-app.vercel.app`.

### 4. Twilio (for real calls)
- Number's **Voice webhook** → `https://your-app.vercel.app/api/voice` (POST).
- Calls now stream to the Render guard server; sessions persist to Supabase; SMS
  alerts send from the guard server.

---

## Env var matrix (who needs what)

| Variable | Web app (Vercel) | Guard server (Render) |
|---|:---:|:---:|
| `DATABASE_URL` | ✅ | ✅ |
| `GEMINI_API_KEY` | ✅ | ✅ |
| `DEEPGRAM_API_KEY` | — | ✅ |
| `NEXT_PUBLIC_GUARD_WS_URL` | ✅ | — |
| `WS_PUBLIC_URL` | ✅ (for `/api/voice`) | — |
| `TWILIO_ACCOUNT_SID/AUTH_TOKEN/PHONE_NUMBER` | — | ✅ (SMS) |
| `GUARDIAN_PHONE` | — | ✅ |

---

## What to enable / set up per provider

- **Supabase:** create project → copy the **Transaction pooler** connection URI (port 6543).
  `bun run db:embed` auto-enables the `pgvector` extension.
- **Gemini (AI Studio):** create an API key. No other setup.
- **Deepgram:** create an API key (Member scope). The free $200 credit covers the hackathon.
- **Twilio:** create account → **buy a phone number** → set its Voice "A call comes in"
  webhook to your `/api/voice` URL. The same number sends the SMS alerts. (Trial accounts
  can only SMS *verified* numbers — verify your phone, or upgrade.)

## Verify

- Web app loads, `/radar` shows the seeded MP data + map.
- `curl "<app>/api/check?upi=sbi-kyc@oksbi&ai=1" -H "x-api-key: flk_demo_key_2026"`
- `/guard` → mic → speak a scammy line → live warnings (+ SMS if a number is set).
- Guard server health: open the Render URL in a browser → "FraudLens guard server: ok".
