# Hackathon Guide — what is what

The judging is heavy on frontend/design + breadth. This maps every module to the
skill it demonstrates, shows the folder layout, what's built, what to change in the
PPT, and reference links for the voice/telephony parts.

## Modules → skill it flexes

| Module | Route | Key files | Skill |
|---|---|---|---|
| Analyzer | `/analyze` | `components/analyzer.tsx`, `app/analyze/actions.ts`, `lib/gemini.ts`, `lib/risk.ts` | AI (structured output) + explainable scoring |
| Multimodal Scan | `/scan` | `components/scan.tsx` (AI Elements PromptInput), `app/scan/actions.ts` | File upload, QR decode (jsQR), OCR + vision + audio (Gemini multimodal) |
| Community DB | `/community` | `components/report-form.tsx`, `community-search.tsx`, `lib/queries.ts` | CRUD + semantic/text search + DB design |
| Scam Radar | `/radar` | `app/radar/page.tsx`, `components/radar-charts.tsx`, `scam-map*.tsx` | Data viz, aggregation, Leaflet map |
| Live Guard | `/guard` | `components/guard.tsx`, `server/guard-server.ts`, `lib/detector.ts` | WebSockets + realtime streaming + STT + AI |
| Sessions | `/sessions` | `app/sessions/*`, `lib/guard-store.ts` | Persistence + per-session detail (summary, transcript, tactics) |
| Public API | `/api/check` | `app/api/check/route.ts`, `lib/api-keys.ts`, `lib/rate-limit.ts`, `/developers` | REST API, hashed keys, rate limiting |

## AI / 2026 stack

- **Gemini 2.5 Flash** (`@google/genai`) — structured JSON output for the analyzer,
  live call-tactic detection, call summaries, and multimodal image/audio analysis.
- **Gemini text-embedding-004 + pgvector** — semantic (meaning-based) search.
- **Deepgram nova-2** — realtime streaming speech-to-text.
- **Hybrid detection** — instant keyword rules + LLM nuance, blended with community
  reputation into one explainable score (`lib/risk.ts`, `lib/detector.ts`).

## Folder structure

```
src/
├─ app/
│  ├─ page.tsx                landing
│  ├─ analyze/               Analyzer (page + server action)
│  ├─ scan/                  Multimodal Scan (page + actions)
│  ├─ community/             Community DB (page + report action)
│  ├─ radar/                 Scam Radar dashboard
│  ├─ guard/                 Live Guard
│  ├─ sessions/             call sessions list + [id] detail
│  ├─ developers/           API docs + key management
│  └─ api/
│     ├─ check/route.ts      public fraud-check endpoint
│     └─ voice/route.ts      Twilio voice webhook (TwiML)
├─ components/
│  ├─ ui/                    shadcn primitives (Base UI)
│  ├─ ai-elements/           shadcn AI Elements (PromptInput)
│  ├─ primitives.tsx         app design system (Container, RiskBadge, RiskMeter…)
│  └─ *.tsx                  feature components
├─ db/                       schema, lazy client, seed, embeddings
├─ lib/                      gemini, risk engine, detector, queries, api-keys, rate-limit, cities
└─ server/guard-server.ts    standalone realtime WS audio server (Bun)
drizzle/                     generated SQL migrations
docs/                        SETUP, DEMO, this file
```

## What's built (checklist)

- [x] Tasteful design system (shadcn + AI Elements, Lucide icons, no emojis, motion)
- [x] Analyzer with real Gemini + reputation blend + reporting
- [x] Multimodal Scan: QR decode, screenshot OCR, audio, AI-media detection
- [x] Community DB: report + semantic/text search
- [x] Scam Radar: stats, trend chart, MP hotspot map, categories, top accounts
- [x] Live Guard: realtime STT + detection + persisted sessions + summaries
- [x] Sessions dashboard: stats, per-session summary + raw transcript + tactics
- [x] Public API: keys (hashed), rate limiting, AI verdict, `/developers` console
- [x] Drizzle migrations + MP/Jabalpur seed data
- [x] Everything cross-linked (nav, radar→sessions, analyzer→community)

## What to change in the original PPT

1. **Slide 4 (Solution):** the hero is no longer "AI reads your message". Reframe to
   the **platform**: Analyzer + Multimodal Scan + Live Guard + Community network + API.
2. **Slide 5 (Architecture):** replace the vague engine box with the real stack —
   Next.js + Bun, Drizzle/Supabase, Gemini (structured + multimodal + embeddings),
   Deepgram realtime STT, WebSocket guard server, Leaflet map, public API.
3. **Add a "Live Guard" slide:** real-time call protection (the wow). Note the honest
   audio path: browser tab/mic now, Twilio Media Streams for real calls.
4. **Add a "Public API" slide:** the B2B angle — banks/Swiggy plug in (keyed,
   rate-limited). This is the business model.
5. **Localise impact:** Madhya Pradesh / Jabalpur framing — the hotspot map uses MP cities.
6. **Drop the fake "92%" mock** — the score is now real and explainable.

## Reference links (voice / telephony / realtime)

- Twilio Media Streams (fork live call audio over WebSocket): https://www.twilio.com/docs/voice/media-streams
- Twilio `<Stream>` TwiML verb: https://www.twilio.com/docs/voice/twiml/stream
- Twilio Voice webhooks: https://www.twilio.com/docs/voice/twiml
- Deepgram realtime streaming STT: https://developers.deepgram.com/docs/getting-started-with-live-streaming-audio
- Deepgram JS SDK: https://github.com/deepgram/deepgram-js-sdk
- Google Gen AI JS SDK: https://googleapis.github.io/js-genai/
- Gemini structured output: https://ai.google.dev/gemini-api/docs/structured-output
- Gemini embeddings: https://ai.google.dev/gemini-api/docs/embeddings
- pgvector: https://github.com/pgvector/pgvector
- AI Elements (shadcn AI components): https://ai-sdk.dev/elements
- react-leaflet: https://react-leaflet.js.org/

**Useful YouTube searches:** “Twilio Media Streams real-time transcription”,
“Deepgram live streaming Node.js”, “Twilio voice webhook ngrok tutorial”,
“build AI voice agent Twilio Deepgram”.
