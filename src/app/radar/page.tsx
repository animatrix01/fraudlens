import { Container, PageHeader } from "@/components/primitives";
import { RadarView } from "@/components/radar-view";

export const metadata = { title: "Scam Radar — FraudLens" };
export const dynamic = "force-dynamic";

export default function RadarPage() {
  return (
    <Container>
      <PageHeader
        eyebrow="Scam Radar"
        title="Fraud intelligence dashboard"
        description="A live view of what's being reported across the network — volumes, categories, hotspots, and the highest-risk accounts right now."
      />
      <RadarView />
    </Container>
  );
}
