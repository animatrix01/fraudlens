# FraudLens

A fraud-intelligence platform for India's digital payments. Check any suspicious
message, link, UPI ID, screenshot, QR code, or **live phone call** — get a clear,
explained verdict, and feed a shared community network that gets smarter with every
report. Built for a hackathon in **Jabalpur, Madhya Pradesh** (seed data is MP-specific).

**Stack:** Next.js 16 · Bun · TypeScript · Tailwind v4 · shadcn/ui + AI Elements ·
Drizzle + Supabase (Postgres + pgvector) · Google Gemini (`@google/genai`) ·
Deepgram (realtime STT) · Twilio (telephony) · Leaflet · motion.

## Modules

| Route | What it does | Skill |
|---|---|---|
| `/analyze` | Paste a message/link/UPI/number → risk score, reasons, advice | Gemini structured output + reputation blend |
| `/scan` | Upload a QR / screenshot / call recording → decode, OCR, transcribe, AI-media check | Multimodal AI + file upload |
| `/community` | Search & report fraud accounts | CRUD + semantic + text search |
| `/radar` | Stats, trends, **MP hotspot map**, top accounts, call stats | Data viz + aggregation |
| `/guard` | Real-time call protection: live transcript + warnings + summary | WebSockets + Deepgram + Gemini |
| `/sessions` | Every guarded call: summary, transcript, tactics | Persistence + dashboards |
| `/developers` + `/api/check` | Public keyed, rate-limited fraud API | REST + auth + rate limiting |

The risk engine (`src/lib/risk.ts`) blends the model verdict with community
reputation into one **explainable** score — every contribution is shown in the UI.

## Quickstart

```bash
bun install
cp .env.example .env.local          # add DATABASE_URL, GEMINI_API_KEY, DEEPGRAM_API_KEY
bun run db:push                     # create tables (or db:generate for migrations)
bun run db:seed                     # MP/Jabalpur sample data + demo API key
bun run db:embed                    # (optional) semantic search embeddings
bun run dev:all                     # web app :3000 + guard server :3030
```

→ Full details in **[docs/SETUP.md](docs/SETUP.md)**.

## Scripts

| Script | Purpose |
|---|---|
| `bun run dev:all` | Next.js + realtime guard server together |
| `bun run dev` / `bun run guard-server` | run them separately |
| `bun run build` | production build |
| `bun run db:generate` | generate SQL migrations into `drizzle/` |
| `bun run db:push` | push schema to the database |
| `bun run db:seed` | seed MP/Jabalpur fraud data + demo API key |
| `bun run db:embed` | build pgvector embeddings for semantic search |

## Docs

- **[docs/SETUP.md](docs/SETUP.md)** — env, **where to get each key**, database, migrations, seed, run, troubleshoot
- **[docs/RUNBOOK.md](docs/RUNBOOK.md)** — run the **voice pipeline**, test **SMS**, verify the **transcript**, debug each layer
- **[docs/DEPLOY.md](docs/DEPLOY.md)** — local + ngrok, and Vercel + Render deployment
- **[docs/DEMO.md](docs/DEMO.md)** — the 5-minute demo script + talking points
- **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** — how it works: stack, file-by-file, diagrams, flows, **judge Q&A**
- **[docs/HACKATHON.md](docs/HACKATHON.md)** — folder structure, module→skill, **PPT changes**, reference links

## Live Guard — how audio connects

A web app can't tap a normal cellular call (mobile OSes block it). FraudLens gets
audio from a path it's allowed to use:

- **Browser (works today):** `/guard` shares a tab's audio (WhatsApp Web / Meet) or
  the mic (phone on speaker) → PCM16 over WebSocket → guard server → Deepgram → live warnings.
- **Real phone calls (production):** point a Twilio number's webhook at `POST /api/voice`;
  it forks call audio via Media Streams to the guard server's `/twilio` endpoint — same pipeline.

## Note

Everything is real — real Gemini, real Deepgram, real DB. No mocked responses or
canned data. AI features degrade gracefully when a key is missing (e.g. Live Guard
falls back to instant keyword rules without Gemini).
