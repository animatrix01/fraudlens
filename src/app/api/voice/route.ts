/**
 * Twilio Voice webhook. Point your Twilio number's "A call comes in" webhook
 * (POST) at  https://<your-app>/api/voice .
 *
 * It forks the live call audio to the guard server (Media Streams) and keeps
 * the line open so the analysis can run in real time.
 */
import { NextResponse } from "next/server";

export async function POST() {
  const streamUrl =
    process.env.WS_PUBLIC_URL || "wss://example.invalid/twilio";

  const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Start>
    <Stream url="${streamUrl}" />
  </Start>
  <Say voice="Polly.Aditi">This call is being protected by Fraud Lens.</Say>
  <Pause length="120" />
</Response>`;

  return new NextResponse(twiml, {
    headers: { "Content-Type": "text/xml" },
  });
}
