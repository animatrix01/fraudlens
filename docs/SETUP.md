# Setup & Run

Everything you need to get FraudLens running locally and test each feature.

## 1. Prerequisites

- [Bun](https://bun.sh) ≥ 1.3 (`curl -fsSL https://bun.sh/install | bash`)
- A free [Supabase](https://supabase.com) project (Postgres)
- A free [Google AI Studio](https://aistudio.google.com/apikey) key (Gemini)
- A free [Deepgram](https://console.deepgram.com) key — only for Live Guard
- (Optional) a [Twilio](https://console.twilio.com) number — only for real phone calls

## 2. Install

```bash
bun install
cp .env.example .env.local
```

## 3. Environment variables (`.env.local`)

| Variable | Needed for | Where to get it |
|---|---|---|
| `DATABASE_URL` | everything with data | Supabase → Settings → Database → Connection string → **URI**, transaction pooler (port 6543) |
| `GEMINI_API_KEY` | Analyzer, Scan, Live Guard AI, embeddings | https://aistudio.google.com/apikey |
| `DEEPGRAM_API_KEY` | Live Guard transcription | https://console.deepgram.com |
| `NEXT_PUBLIC_GUARD_WS_URL` | browser → guard server | default `ws://localhost:3030/listen` |
| `WS_PUBLIC_URL` | Twilio Media Streams | a public `wss://…/twilio` (ngrok) |
| `TWILIO_*` | real phone calls | https://console.twilio.com |

### Where to get each key (step by step)

**`DATABASE_URL` — Supabase (free)**
1. Go to https://supabase.com → sign in → **New project**. Name it, set a **database
   password** (save it!), pick a region (Mumbai or Singapore), create. Wait ~2 min.
2. Left sidebar → **Settings** (gear) → **Database** → **Connection string** → **URI** tab.
3. Choose **Transaction pooler** (port `6543`). Copy the string.
4. Replace `[YOUR-PASSWORD]` in it with your database password.
5. Paste it as `DATABASE_URL` in `.env.local`.

**`GEMINI_API_KEY` — Google AI Studio (free)**
1. Go to https://aistudio.google.com/apikey → sign in with a Google account.
2. Click **Create API key** → **Create API key in new project** → copy it.
3. Paste as `GEMINI_API_KEY`. (Free tier is plenty for the demo.)

**`DEEPGRAM_API_KEY` — Deepgram (free $200 credit)**
1. Go to https://console.deepgram.com → sign up.
2. Left sidebar → **API Keys** → **Create a New API Key** → name it, give it "Member"
   scope → copy it (shown once).
3. Paste as `DEEPGRAM_API_KEY`.

**`TWILIO_*` + `WS_PUBLIC_URL` — Twilio (optional, only for real phone calls)**
1. Go to https://www.twilio.com/try-twilio → sign up. The Console home shows your
   **Account SID** and **Auth Token** → put them in `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN`.
2. **Phone Numbers → Manage → Buy a number** (trial credit covers it) → set `TWILIO_PHONE_NUMBER`.
3. Expose the guard server publicly: `npx ngrok http 3030` → copy the `https` URL.
   Set `WS_PUBLIC_URL` to `wss://<that-host>/twilio`.
4. In the Twilio number's **Voice configuration**, set **"A call comes in" → Webhook →
   `https://<your-app>/api/voice`** (HTTP POST).

> You don't need all keys to demo. Minimum for a great demo: `DATABASE_URL` +
> `GEMINI_API_KEY`. Add `DEEPGRAM_API_KEY` for Live Guard. Twilio is only for real calls.

## 4. Database

The schema lives in `src/db/schema.ts`. Two ways to create the tables:

**Fast (dev):** push the schema directly.
```bash
bun run db:push
```

**Migrations (reproducible):** generate + apply SQL migration files (in `drizzle/`).
```bash
bun run db:generate     # writes drizzle/NNNN_*.sql from the schema
# apply it: run the SQL in Supabase SQL editor, or use db:push
```

Then load realistic **Madhya Pradesh / Jabalpur** sample data:
```bash
bun run db:seed
```
This inserts fraud UPI IDs / numbers / links, reports across MP cities (Jabalpur,
Indore, Bhopal, Gwalior, Ujjain, Sagar, Rewa, Satna, Ratlam, Dewas, Katni), a
sample Live Guard session, and a demo API key (`flk_demo_key_2026`).

**Semantic search (optional, AI):** build embeddings with pgvector.
```bash
bun run db:embed        # enables pgvector, creates entity_embedding, embeds all entities
```
If you skip this, search automatically falls back to text search — nothing breaks.

## 5. Run

```bash
bun run dev:all     # Next.js (http://localhost:3000) + guard server (:3030)
```
Or separately: `bun run dev` and `bun run guard-server`.

## 6. Test each feature

- **Analyzer** — `/analyze`, paste `sbi-kyc@oksbi` or a fake-KYC SMS → verdict + reasons.
- **Community DB** — `/community`, search “kyc” (semantic if embedded) and submit a report.
- **Scam Radar** — `/radar`, see stats, trend chart, the MP hotspot map, top accounts.
- **Live Guard** — `/guard`, click “Use microphone”, speak a scammy line
  (“share the OTP, your account will be blocked”) → live warnings → end → summary → `/sessions`.
- **Scan** — `/scan`, upload a UPI QR image, a scam screenshot, or an audio clip.
- **Public API** — see below.

### Public API quick test
```bash
curl "http://localhost:3000/api/check?upi=sbi-kyc@oksbi&ai=1" \
  -H "x-api-key: flk_demo_key_2026"
```
Mint your own keys at `/developers`.

## 7. Troubleshooting

- **“Database not connected”** — `DATABASE_URL` missing/wrong, or tables not created (`bun run db:push && bun run db:seed`).
- **Live Guard “Could not reach the guard server”** — run `bun run guard-server` (port 3030).
- **Analyzer error about Gemini** — set `GEMINI_API_KEY` in `.env.local`.
- **Map not loading** — it's client-only (Leaflet); a hard refresh fixes HMR edge cases.
- **WS server can't be serverless** — for deployment, host `guard-server` on Render/Fly/Railway, not Vercel functions.
