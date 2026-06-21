import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Container, PageHeader } from "@/components/primitives";
import { Guard } from "@/components/guard";

export const metadata = { title: "Live Guard — FraudLens" };

export default function GuardPage() {
  return (
    <Container>
      <div className="flex items-start justify-between gap-4">
        <PageHeader
          eyebrow="Live Guard"
          title="Real-time call protection"
          description="Share a call tab or use your microphone. FraudLens transcribes the conversation live and warns you the moment a scam tactic appears — then summarises the call when it ends."
        />
        <Link
          href="/sessions"
          className="mt-1 flex shrink-0 items-center gap-1 text-sm font-medium text-muted-foreground transition-colors hover:text-ink"
        >
          Past sessions
          <ArrowRight className="size-3.5" />
        </Link>
      </div>
      <Guard />
    </Container>
  );
}
