# Architecture & How It Works

Everything you need to explain FraudLens end-to-end: the stack and why, the
file-by-file layout, the data model, the flows for each feature, and a "questions
you'll get asked" section for the judges.

---

## 1. Tech stack (and why)

| Layer | Choice | Why |
|---|---|---|
| Framework | **Next.js 16** (App Router) | one codebase for UI + server actions + API routes; SSR |
| Runtime / pkg mgr | **Bun** | fast installs, runs the TS guard server directly |
| Language | **TypeScript** | type safety across UI ↔ server ↔ DB |
| Styling | **Tailwind v4 + shadcn/ui (Base UI) + AI Elements** | consistent, accessible, tasteful components; Lucide icons |
| Motion | **motion** | subtle entrance/reveal animations |
| DB | **Supabase (Postgres) + pgvector** | managed Postgres + vector search |
| ORM | **Drizzle** | typed schema + queries + migrations |
| AI | **Google Gemini (`@google/genai`)** | structured JSON, multimodal (image/audio), embeddings |
| Speech | **Deepgram (nova-2)** | realtime streaming STT |
| Telephony | **Twilio** | call audio (Media Streams) + SMS alerts |
| Maps | **Leaflet + react-leaflet** + CARTO tiles | scam hotspot map, no API key |
| Realtime | **ws** (WebSocket) | live audio in + warnings out |

**Two deployables:** the Next.js app (Vercel) and the realtime guard server
(Render/Fly) — a WebSocket server can't run serverless.

---

## 2. System diagram

```
                         ┌──────────────────────── Browser ────────────────────────┐
                         │  Next.js UI (RSC + client components, shadcn + AI Elements)│
                         └───┬───────────────┬────────────────┬───────────────┬──────┘
        server actions / RSC │               │ WebSocket (PCM) │  REST         │ tab/mic audio
                             ▼               ▼                 ▼               │
                   ┌───────────────┐   ┌─────────────┐   ┌──────────┐         │
                   │ Next server   │   │ guard-server│   │/api/check│         │
                   │ (actions,     │   │  (Bun, ws)  │   │ (keys +  │         │
                   │  /api routes) │   │             │   │  limit)  │         │
                   └───┬────────┬──┘   └──┬───────┬──┘   └────┬─────┘         │
              Gemini   │        │ Drizzle │       │ Deepgram   │ Drizzle      │
            (analyze,  │        ▼         │       ▼            ▼              │
           scan, embed)▼   ┌─────────────────────────────────────┐          │
            ┌────────────┐ │     Supabase Postgres + pgvector      │◄─────────┘
            │  Gemini API│ │ scam_entity · report · guard_session  │
            └────────────┘ │ detection · api_key · entity_embedding│
            ┌────────────┐ └─────────────────────────────────────┘
            │ Deepgram   │        ▲ Twilio Media Streams (real calls)  ▲ Twilio SMS (alerts)
            └────────────┘        └─ Twilio ──────────────────────────┘
```

---

## 3. Folder structure (file-by-file)

```
src/app/
  layout.tsx              root shell: fonts, nav, footer, tooltip + toast providers
  page.tsx                landing (hero, stats, module grid, how-it-works)
  globals.css             design tokens (warm-stone palette) + shadcn theme mapping
  analyze/
    page.tsx              Analyzer page
    actions.ts            analyzeInput() + reportFromAnalyzer() (server actions)
  scan/
    page.tsx              Multimodal Scan page
    actions.ts            scanImage() / scanAudio() (server actions → Gemini multimodal)
  community/
    page.tsx              search + list of reported entities
    actions.ts            submitReport() (server action)
  radar/page.tsx          dashboard: stats, trend, MP map, categories, top accounts
  guard/page.tsx          Live Guard page
  sessions/
    page.tsx              call sessions list + stats
    [id]/page.tsx         one session: summary, transcript, tactics
  developers/
    page.tsx              API docs + key console
    actions.ts            createKeyAction()
  api/
    check/route.ts        PUBLIC fraud-check endpoint (keys + rate limit + AI)
    voice/route.ts        Twilio voice webhook → TwiML <Stream>

src/components/
  site-nav.tsx            top nav (active states)
  site-footer.tsx         global footer
  primitives.tsx          design system: Container, PageHeader, RiskBadge, RiskMeter, Stat, ConfigNeeded
  analyzer.tsx            Analyzer UI (input, result, report)
  scan.tsx                Scan UI (AI Elements PromptInput, QR decode, result cards, motion)
  community-search.tsx    debounced search box
  report-form.tsx         add-a-report form
  radar-charts.tsx        Recharts trend chart
  scam-map.tsx            client wrapper (dynamic import, ssr:false)
  scam-map-inner.tsx      Leaflet map (CircleMarkers per city)
  guard.tsx               Live Guard client (mic/tab capture → WS → live UI + suspicion level)
  api-keys-panel.tsx      create/list API keys
  ai-elements/prompt-input.tsx   shadcn AI Elements uploader
  ui/*                    shadcn primitives

src/lib/
  gemini.ts               ALL Gemini calls: analyze, live tactics, summary, image, audio, embeddings, SMS copy
  risk.ts                 input classification + the explainable blend (LLM + reputation)
  detector.ts             instant keyword rules + suspicion level (1–5) + running score
  queries.ts              all DB reads/writes (reputation, search, semantic, stats, sessions)
  api-keys.ts             generate/validate/hash API keys
  rate-limit.ts           in-memory sliding-window limiter
  notify.ts               Twilio SMS sender (REST)
  guard-store.ts          persist a finished session (used by guard server)
  guard-types.ts          shared WS event contracts (browser ↔ guard server)
  cities.ts               MP city coordinates for the map
  utils.ts                cn(), risk band/label, timeAgo

src/db/
  schema.ts               Drizzle tables + enums + types
  index.ts                lazy Drizzle client (never throws on import)
  seed.ts                 MP/Jabalpur sample data + demo API key
  embeddings.ts           pgvector setup + Gemini embeddings (bun run db:embed)

src/server/
  guard-server.ts         standalone Bun WebSocket server (browser + Twilio audio → STT → detection → events + SMS)

drizzle/                  generated SQL migrations
docs/                     SETUP · DEPLOY · DEMO · HACKATHON · this file
Dockerfile.guard · render.yaml   deploy the guard server
```

---

## 4. Data model

```
scam_entity (a UPI/phone/url/domain)
  id, type, value(unique), display_name, risk_score, report_count,
  is_flagged, first_seen, last_reported
        │ 1
        │
        ▼ N
report
  id, entity_id→, category, evidence_text, reporter_label, city, status, created_at

guard_session (one Live Guard call)
  id, call_sid, source(browser|twilio), from_number, transcript,
  verdict, score, bullets(json), advice, created_at
        │ 1
        ▼ N
detection
  id, session_id→, tactic, severity(1–5), quote, at_second

api_key            id, name, prefix, key_hash(unique), rate_limit, calls, last_used, created_at
entity_embedding   entity_id→ (pk), embedding vector(768)        [created by db:embed]
```

Risk scoring lives in code, not the DB: `computeEntityRisk()` (reputation) and
`blendAnalysis()` (LLM + reputation) in `src/lib/risk.ts`; `riskFromDetections()`
+ `suspicionLevel()` in `src/lib/detector.ts`.

---

## 5. Feature flows

### Analyzer (`/analyze`)
```
User input ─▶ analyzeInput() [server action]
  ├─ classifyInput() → kind (text/upi/phone/url) + extract embedded entity
  ├─ getReputation(value)            → community reports (Postgres)
  ├─ analyzeWithGemini(raw, kind)    → {scamProbability, category, tactics[quote], reasoning, advice}  (structured JSON)
  └─ blendAnalysis(llm, reputation)  → explainable score + signals (each contribution shown)
     ▼ UI: risk meter, "Why" signals, quoted tactics, advice, [Report]
Report ─▶ reportFromAnalyzer() → addReport() → recompute risk → revalidate /community,/radar
```

### Multimodal Scan (`/scan`)
```
Upload (AI Elements PromptInput) ─▶ blob → base64
  ├─ image: jsQR decode (client) → if QR payload → analyzeInput(payload)
  │         scanImage(base64) [server] → Gemini vision: OCR + scam verdict + AI-generated assessment
  └─ audio: scanAudio(base64) [server] → Gemini audio: transcript + scam verdict + synthetic-voice assessment
     ▼ animated result cards (verdict, authenticity, OCR/transcript, advice)
```

### Community DB (`/community`)
```
Search ─▶ searchEntities(q)
   ├─ semanticSearch(q): embedText(q) → pgvector cosine (entity_embedding)   [if available]
   └─ fallback: ILIKE substring match
Report form ─▶ submitReport() → addReport() (upsert entity, insert report, recompute risk)
```

### Scam Radar (`/radar`)
```
RSC fetches in parallel: getStats, getCategoryBreakdown, getDailySeries,
  getTopCities, getTopEntities, getSessionStats
  ▼ stat cards · Recharts 14-day trend · Leaflet MP hotspot map · category bars · top accounts · call stats
```

### Live Guard (`/guard`)  — the realtime pipeline
```
Browser: getUserMedia / getDisplayMedia → AudioContext → PCM16 16k → WebSocket /listen
   (or Twilio call → /api/voice TwiML <Stream> → mu-law 8k → WebSocket /twilio)
        ▼ guard-server (Bun)
   Deepgram live STT ──final transcript──▶ caption event
        ├─ detectKeywords()           instant rules → detection + risk(score, band, level 1–5)
        ├─ detectTacticsLLM() (debounced 2.5s) Gemini → nuanced detections
        └─ at level ≥ 4: composeAlertSms(level, tactics, context) → Twilio SMS to guardian
        ▼ on stop: summarizeCall() → summary event; saveGuardSession() (Postgres);
                   composeFinalSms() → "all clear ✅" or recap SMS
   events stream back over WS → live UI (transcript, warning cards, suspicion dots, summary)
```

### Public API (`/api/check`)
```
GET /api/check?upi=…&ai=1  (x-api-key header)
  ├─ validateApiKey()  → sha-256 hash lookup
  ├─ rateLimit()       → sliding window per key (429 if exceeded)
  ├─ getReputation()   → community signal
  └─ analyzeWithGemini() (if &ai=1)
  ▼ JSON: {query, reputation, analysis, rateLimit} + X-RateLimit-* headers
```

---

## 6. The AI layer (`src/lib/gemini.ts`)

All calls use the `@google/genai` SDK, **structured output** (`responseSchema` +
`responseMimeType: application/json`), and `thinkingBudget: 0` for low latency.

| Function | Model | Purpose |
|---|---|---|
| `analyzeWithGemini` | gemini-2.5-flash | text/UPI/link scam verdict (JSON) |
| `analyzeImage` | gemini-2.5-flash | screenshot OCR + scam + AI-generated check (multimodal) |
| `analyzeAudio` | gemini-2.5-flash | transcribe + scam + synthetic-voice check (multimodal) |
| `detectTacticsLLM` | gemini-2.5-flash | live call tactics (JSON array) |
| `summarizeCall` | gemini-2.5-flash | end-of-call verdict + bullets |
| `composeAlertSms` / `composeFinalSms` | gemini-2.5-flash | level- and context-aware SMS copy |
| `embedText` | text-embedding-004 | 768-dim vector for semantic search |

Plus **Deepgram nova-2** for realtime STT in the guard server. **Hybrid design:**
instant keyword rules give sub-second flags; the LLM adds nuance on top; both blend
with community reputation into one explainable score — never a single black-box number.

---

## 7. Security & robustness

- API keys are **hashed (SHA-256)**; the plaintext is shown once at creation.
- Per-key **rate limiting** (sliding window) with `429` + `Retry-After`.
- The DB client is **lazy** (`src/db/index.ts`) so a missing `DATABASE_URL` never
  crashes a build; pages catch DB errors and render a "configure DB" state.
- Every AI feature **degrades gracefully**: no Gemini → Analyzer/Scan show a clear
  message, Live Guard falls back to instant keyword rules and static SMS copy.
- Semantic search **falls back** to text search if pgvector/embeddings aren't set up.

---

## 8. Questions you'll get asked (with answers)

**"Isn't this just a ChatGPT wrapper?"**
No. The score blends three signals — language intent (LLM), community reputation
(our network), and a 1–5 suspicion engine — and every contribution is shown.
Live Guard adds realtime STT + instant rules; Scan adds multimodal + QR decode;
search uses vector embeddings. The LLM is one input, not the whole product.

**"How do you get the audio for a live phone call? Isn't that blocked?"**
Right — mobile OSes block tapping a normal cellular call. We don't fake it. Audio
comes from a path we're allowed to use: the browser (tab/mic) today, or **Twilio
Media Streams** for real calls — Twilio forks the call audio to our WebSocket server.

**"Where does the warning go?"**
Live on the web page (WebSocket), and as an **AI-written SMS** to the user or a
family guardian when suspicion hits level 4+, plus an "all clear / recap" SMS at the
end. The SMS is grounded in what the caller actually said.

**"How does the public API scale / stay secure?"**
Stateless route, hashed keys, per-key rate limiting, JSON responses with rate-limit
headers. A bank or app calls `GET /api/check?upi=…` and blocks the payment if it's
flagged. (For multi-instance, swap the in-memory limiter for Redis — same interface.)

**"How is the search 'AI'?"**
Gemini embeds each entity into a 768-dim vector (pgvector); a query is embedded and
matched by cosine similarity, so "fake bank kyc" finds related entities by meaning,
not just substring. Falls back to text search if embeddings aren't built.

**"What's actually real vs mocked?"**
All of it is real — real Gemini, real Deepgram, real Postgres, real Twilio. No canned
responses. Seed data is realistic MP/Jabalpur fraud data so the dashboards look live.

**"Why two servers?"**
A WebSocket server needs a persistent connection, which serverless (Vercel) doesn't
allow — so the realtime guard server runs as its own container (Render/Fly).

**"What would you build next?"**
Account Aggregator integration for real bank signals, a graph of mule-account
clusters, multilingual STT tuning for more Indian languages, and Web Push so alerts
reach phones without SMS cost.
