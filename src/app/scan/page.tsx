import { Container, PageHeader } from "@/components/primitives";
import { Scan } from "@/components/scan";

export const metadata = { title: "Scan — FraudLens" };

export default function ScanPage() {
  return (
    <Container className="max-w-3xl">
      <PageHeader
        eyebrow="Multimodal Scan"
        title="Scan a QR, screenshot, or recording"
        description="Upload a UPI QR code, a scam screenshot, or a recorded call. We decode and check the QR, read screenshots with OCR, transcribe audio, and flag likely AI-generated media."
      />
      <Scan />
    </Container>
  );
}
