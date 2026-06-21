# Demo Script (≈ 5 minutes)

Goal: show a connected fraud-intelligence platform, not 6 separate toys. The
through-line: **detect → explain → report → network learns → others plug in.**

Set up before you present:
- `bun run dev:all` running, DB seeded (`bun run db:seed`), embeddings built (`bun run db:embed`).
- A UPI QR image, a scam-SMS screenshot, and a short scam-call audio clip ready.
- Two short scripted lines you can say into the mic for Live Guard.

---

### 0. Landing (10s)
Open `/`. One line: *"FraudLens checks any message, link, UPI ID, or live call for
fraud — and it's a shared network that gets smarter with every report."*

### 1. Analyzer (45s) — the core
`/analyze` → click the **Fake KYC SMS** example.
- Point at the **risk score**, the **“Why” signals** (LLM intent + community reports
  blended), the **tactics with exact quotes**, and the plain-language **advice**.
- Note the badge: it found the UPI ID in the **community database** (23 reports).
- Say: *"The score isn't a black box — every contribution is shown."*

### 2. Scan (45s) — multimodal / the PPT QR idea, done for real
`/scan` → upload the **UPI QR image**.
- It **decodes the QR**, checks the payee against the DB, runs OCR, and gives a verdict.
- Then upload the **scam screenshot** → OCR + scam read. Mention **AI-generated media
  detection** (honest confidence) — the 2026 deepfake angle.

### 3. Live Guard (75s) — the hard flex, the “wow”
`/guard` → **Use microphone** → speak:
> *"Hello, I'm calling from SBI. Your KYC has expired and your account will be blocked
> in 30 minutes. Please share the OTP you just received."*
- Watch **live warnings cascade** (impersonation → urgency → OTP request) and the risk
  meter climb, all in real time (Deepgram STT + rules + Gemini).
- Click **End & summarise** → AI verdict + advice. Open `/sessions` → the call is saved
  with full transcript + detected tactics.

### 4. Scam Radar (45s) — the network view
`/radar` → stats, the 14-day trend, **the Madhya Pradesh hotspot map** (point at
Jabalpur), top categories, highest-risk accounts, and the Live Guard call stats.
Say: *"This is the intelligence layer — every report and call feeds it."*

### 5. Public API (40s) — the business model
`/developers` → show the docs, then in a terminal:
```bash
curl "http://localhost:3000/api/check?upi=sbi-kyc@oksbi&ai=1" -H "x-api-key: flk_demo_key_2026"
```
Say: *"A bank or a Swiggy can plug FraudLens into their own checkout — keyed,
rate-limited, milliseconds. The website is just one client of the same brain."*

### Close (15s)
*"One platform: it explains scams to a grandparent, catches a live call, maps where
it's spreading in MP, and lets any app query it. That's a fraud-intelligence layer."*

---

## If something is offline
- No `GEMINI_API_KEY`: Analyzer/Scan show a clear message; Live Guard still runs on
  the instant keyword rules. Lead with Community DB + Radar + the API instead.
- No `DEEPGRAM_API_KEY`: skip the live mic demo; show a **saved session** from `/sessions`.
- Always have the seeded data so Radar/Community/Map look full.
