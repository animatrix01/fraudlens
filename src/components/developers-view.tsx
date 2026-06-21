import { ConfigNeeded } from "@/components/primitives";
import { Card } from "@/components/ui/card";
import { ApiKeysPanel } from "@/components/api-keys-panel";
import { listApiKeys } from "@/lib/api-keys";
import type { ApiKey } from "@/db/schema";

function Code({ children }: { children: string }) {
  return (
    <pre className="overflow-x-auto rounded-lg border border-line bg-surface-muted p-4 font-mono text-[13px] leading-relaxed text-ink-soft">
      {children}
    </pre>
  );
}

export async function DevelopersView() {
  let keys: ApiKey[] | null = null;
  try {
    keys = await listApiKeys();
  } catch {
    keys = null;
  }

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="space-y-6 lg:col-span-3">
        <Card className="p-5">
          <h3 className="text-sm font-semibold text-ink">Endpoint</h3>
          <div className="mt-3">
            <Code>{`GET /api/check?upi=sbi-kyc@oksbi
GET /api/check?phone=+919876500011
GET /api/check?url=http://sbi-kyc-update.in
GET /api/check?q=<free text>&ai=1`}</Code>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            Authenticate with an{" "}
            <code className="font-mono text-ink-soft">x-api-key</code> header (or{" "}
            <code className="font-mono text-ink-soft">?key=</code>). Add{" "}
            <code className="font-mono text-ink-soft">&amp;ai=1</code> to include the
            Gemini verdict.
          </p>
        </Card>

        <Card className="p-5">
          <h3 className="text-sm font-semibold text-ink">Example</h3>
          <div className="mt-3">
            <Code>{`curl "http://localhost:3000/api/check?upi=sbi-kyc@oksbi&ai=1" \\
  -H "x-api-key: flk_demo_key_2026"`}</Code>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">Response:</p>
          <div className="mt-2">
            <Code>{`{
  "query": { "kind": "upi", "value": "sbi-kyc@oksbi" },
  "reputation": { "known": true, "riskScore": 94, "reportCount": 7, "isFlagged": true },
  "analysis": { "scamProbability": 0.96, "category": "Fake KYC", "advice": "..." },
  "rateLimit": { "remaining": 119, "limit": 120 }
}`}</Code>
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="text-sm font-semibold text-ink">Notes</h3>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li>
              Rate limits are per key, per minute. Responses include{" "}
              <code className="font-mono text-ink-soft">X-RateLimit-Remaining</code>.
            </li>
            <li>Keys are stored hashed (SHA-256); shown in full only once.</li>
            <li>
              Demo key{" "}
              <code className="font-mono text-ink-soft">flk_demo_key_2026</code> is
              seeded by <code className="font-mono text-ink-soft">bun run db:seed</code>.
            </li>
          </ul>
        </Card>
      </div>

      <div className="lg:col-span-2">
        {keys === null ? <ConfigNeeded /> : <ApiKeysPanel keys={keys} />}
      </div>
    </div>
  );
}
