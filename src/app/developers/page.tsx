import { Container, PageHeader } from "@/components/primitives";
import { DevelopersView } from "@/components/developers-view";

export const metadata = { title: "Developers — FraudLens" };
export const dynamic = "force-dynamic";

export default function DevelopersPage() {
  return (
    <Container className="max-w-4xl">
      <PageHeader
        eyebrow="Developers"
        title="Public fraud-check API"
        description="Query the FraudLens reputation engine from your own app, bot, or checkout flow. Authenticated with an API key and rate-limited per key."
      />
      <DevelopersView />
    </Container>
  );
}
