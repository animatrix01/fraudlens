# Runbook — run, test & debug (voice, SMS, transcript)

A practical, copy-paste guide to running the voice pipeline, testing SMS, confirming
the transcript works, and debugging when it doesn't.

> Keys & where to get them: see **docs/SETUP.md**. Deploying: see **docs/DEPLOY.md**.

---

## 0. One-time setup

```bash
bun install
cp .env.example .env.local
# minimum to run voice: DATABASE_URL, GEMINI_API_KEY, DEEPGRAM_API_KEY
# for SMS:               TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER, GUARDIAN_PHONE
bun run db:push
bun run db:seed
bun run db:embed        # optional (semantic search)
```

---

## 1. Run the voice thing (Live Guard) — local browser mode

This is the mode you demo. No Twilio needed.

```bash
bun run dev:all         # starts Next.js (:3000) AND the guard server (:3030)
```

Watch the terminal for the guard server banner:
```
[guard-server] listening on :3030  (/listen browser · /twilio media streams)
  Deepgram: configured · Gemini: configured
```
- `Deepgram: MISSING` → `DEEPGRAM_API_KEY` isn't set → transcription won't work.
- `Gemini: missing (keyword rules only)` → still works, just no AI nuance/summary.

Then:
1. Open `http://localhost:3000/guard`.
2. (Optional) type a phone in **"Alert a phone by SMS"** to test SMS (see §3).
3. Click **Use microphone** (allow the mic prompt) — or **Guard a call tab** and pick
   a tab playing a call (tick "share tab audio").
4. Speak a scripted scam line:
   > "Hello, I'm calling from SBI. Your KYC has expired and your account will be
   > blocked in 30 minutes. Please share the OTP you just received."
5. You should see, within ~1–2s: the **live transcript**, **warning cards**
   (impersonation → urgency → OTP request), and the **suspicion dots climb to 4–5/5**.
6. Click **End & summarise** → AI verdict + advice. Open `/sessions` → the call is
   saved with transcript + tactics.

---

## 2. Is the transcript actually working? (Deepgram)

The transcript is the first thing to verify — everything else depends on it.

**Good signs**
- Words appear under "Live transcript" as you speak.
- The guard server banner says `Deepgram: configured`.

**If the transcript stays empty:**

| Symptom | Cause | Fix |
|---|---|---|
| Banner says `Deepgram: MISSING` | no key | set `DEEPGRAM_API_KEY` in `.env.local`, restart `bun run guard-server` |
| "Could not reach the guard server" toast | guard server not running / wrong URL | run `bun run guard-server`; check `NEXT_PUBLIC_GUARD_WS_URL` (default `ws://localhost:3030/listen`) |
| Mic permission denied | browser blocked mic | allow mic for `localhost`; reload |
| Connected but no words | no real audio (silent mic / wrong device) | check OS input device; speak louder; try "Guard a call tab" with audible audio |
| `error` toast with a Deepgram message | bad key / quota | verify the key at console.deepgram.com |

**Debug steps**
1. Guard server terminal — errors print there (`[guard-server]` + Deepgram errors).
2. Browser **DevTools → Network → WS** → select the `localhost:3030` socket → **Messages**.
   You should see outgoing **binary** frames (your audio) and incoming JSON like
   `{"type":"caption","text":"..."}` and `{"type":"risk",...}`.
3. Browser **Console** for permission / WebSocket errors.
4. Sanity-check the key:
   ```bash
   curl -s https://api.deepgram.com/v1/projects \
     -H "Authorization: Token $DEEPGRAM_API_KEY" | head
   ```

---

## 3. Test SMS alerts

SMS fires from the **guard server**, so its env (not the Next app) needs the Twilio vars.

**Setup**
```bash
# in .env.local (read by the guard server locally)
TWILIO_ACCOUNT_SID=AC...
TWILIO_AUTH_TOKEN=...
TWILIO_PHONE_NUMBER=+1...        # your Twilio number
GUARDIAN_PHONE=+91...            # default alert number (or type one in the Guard UI)
```
> Twilio **trial** accounts can only SMS **verified** numbers — verify your phone in
> the Twilio console first (or upgrade).

**Trigger it**
1. Restart `bun run guard-server` after editing `.env.local`.
2. `/guard` → enter your phone in the SMS field → start the mic.
3. Speak escalating scam lines until **suspicion reaches level 4–5** (mention "share
   the OTP" + "transfer the money now" — those are severity-5 tactics).
4. You get a toast **"Guardian alerted — SMS sent to +91…"** and a real text arrives.
5. End the call → a second **"all clear / recap" SMS** arrives.

The SMS is **written by Gemini**, tuned to the level, and references what the caller
said (e.g. "they asked for your OTP"). With no Gemini key it sends a sensible static fallback.

**If no SMS arrives**

| Check | How |
|---|---|
| Guard server has Twilio env? | restart guard server; it reads `.env.local` |
| Number verified (trial)? | Twilio console → Verified Caller IDs |
| Level actually hit 4+? | watch the suspicion dots in the UI |
| Twilio error? | guard server logs; or Twilio console → Monitor → Logs → Messaging |
| Quick API sanity test | see command below |

```bash
curl -X POST "https://api.twilio.com/2010-04-01/Accounts/$TWILIO_ACCOUNT_SID/Messages.json" \
  --data-urlencode "To=$GUARDIAN_PHONE" \
  --data-urlencode "From=$TWILIO_PHONE_NUMBER" \
  --data-urlencode "Body=FraudLens test" \
  -u "$TWILIO_ACCOUNT_SID:$TWILIO_AUTH_TOKEN"
```

---

## 4. Real phone calls (Twilio Media Streams) — local with ngrok

For an actual inbound call (not the browser), Twilio must reach your machine.

```bash
ngrok http 3000     # Next app  → https://AAAA.ngrok-free.app
ngrok http 3030     # guard srv  → https://BBBB.ngrok-free.app
```
```bash
# .env.local
WS_PUBLIC_URL="wss://BBBB.ngrok-free.app/twilio"
```
Twilio console → your number → **Voice → "A call comes in" → Webhook**:
```
https://AAAA.ngrok-free.app/api/voice   (HTTP POST)
```
Restart `bun run dev:all`. **Call the number** → speak → the call streams to your
guard server (audio → Deepgram → detection), the session appears in `/sessions`, and
SMS fires to `GUARDIAN_PHONE` if it turns risky.

**Debug Twilio**
- ngrok web inspector: open `http://127.0.0.1:4040` → see the `POST /api/voice` hit and
  the WS upgrade to `/twilio`.
- Twilio console → **Monitor → Logs → Calls / Errors** for webhook failures.
- Confirm `WS_PUBLIC_URL` ends in `/twilio` and uses `wss://`.

---

## 5. Test the rest quickly

```bash
# Public API
curl "http://localhost:3000/api/check?upi=sbi-kyc@oksbi&ai=1" -H "x-api-key: flk_demo_key_2026"
```
- **Analyzer** `/analyze` → click an example → verdict + reasons.
- **Scan** `/scan` → upload a UPI QR / screenshot / audio clip.
- **Community** `/community` → search "kyc", submit a report.
- **Radar** `/radar` → stats, trend, MP map, top accounts.
- **Sessions** `/sessions` → your guarded calls.

---

## 6. Debug map (which layer is broken?)

| Where it shows | Look at |
|---|---|
| Page says "Database not connected" | `DATABASE_URL`; did you run `db:push` + `db:seed`? |
| Analyzer/Scan "Gemini not configured" | `GEMINI_API_KEY` in `.env.local` |
| No transcript | guard server running + `DEEPGRAM_API_KEY` (see §2) |
| No live warnings but transcript works | Gemini optional layer; keyword rules still fire — check guard logs for model errors |
| No SMS | Twilio env on the **guard server** + verified number (see §3) |
| Real call not connecting | ngrok tunnels + Twilio webhook + `WS_PUBLIC_URL` (see §4) |
| Map blank | client-only (Leaflet) — hard refresh; check console |

**Logs to keep open while demoing**
- the `bun run guard-server` terminal (Deepgram/Gemini/Twilio errors print here),
- browser DevTools → Console + Network/WS.

---

## 7. Deployment recap (full guide in docs/DEPLOY.md)

- **DB:** Supabase (run `db:push`/`db:seed`/`db:embed` from your machine).
- **Guard server:** Render via `Dockerfile.guard` + `render.yaml`. Set
  `DEEPGRAM_API_KEY`, `GEMINI_API_KEY`, `DATABASE_URL`, `TWILIO_*`, `GUARDIAN_PHONE`.
  You get `wss://<app>.onrender.com/listen` and `/twilio`.
- **Web app:** Vercel. Set `DATABASE_URL`, `GEMINI_API_KEY`,
  `NEXT_PUBLIC_GUARD_WS_URL=wss://<guard>/listen`, `WS_PUBLIC_URL=wss://<guard>/twilio`.
- **Twilio:** point the number's voice webhook at `https://<app>.vercel.app/api/voice`.

---

## 8. Pre-demo checklist

- [ ] `bun run dev:all` up; guard banner shows Deepgram + Gemini **configured**
- [ ] DB seeded — `/radar` and `/community` look full (MP data + map)
- [ ] `/guard` mic test → transcript + warnings + suspicion dots work
- [ ] SMS test → alert + all-clear texts arrive on a verified number
- [ ] `/api/check` curl returns JSON with the demo key
- [ ] keep the guard-server terminal + browser console visible for confidence
