import { Container, PageHeader } from "@/components/primitives";
import { DetectTabs } from "@/components/detect-tabs";

export const metadata = { title: "Detect — FraudLens" };

export default function DetectPage() {
  return (
    <Container>
      <PageHeader
        eyebrow="Detect"
        title="Check anything for fraud"
        description="One place to check a message, scan a QR / screenshot / recording, or guard a live call — each explained in plain words, with the community database behind it."
      />
      <DetectTabs />
    </Container>
  );
}
