import { Container, PageHeader } from "@/components/primitives";
import { Analyzer } from "@/components/analyzer";

export const metadata = {
  title: "Analyzer — FraudLens",
};

export default function AnalyzePage() {
  return (
    <Container>
      <PageHeader
        eyebrow="Analyzer"
        title="Check something suspicious"
        description="Paste a message, payment link, UPI ID, or phone number. We read the intent, cross-check the community database, and tell you exactly what's wrong — and what to do."
      />
      <Analyzer />
    </Container>
  );
}
