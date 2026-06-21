import { Container, PageHeader } from "@/components/primitives";
import { CommunityView } from "@/components/community-view";

export const metadata = { title: "Community DB — FraudLens" };
export const dynamic = "force-dynamic";

export default async function CommunityPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; sort?: string }>;
}) {
  const { q = "", sort } = await searchParams;
  const sortMode: "risk" | "newest" = sort === "newest" ? "newest" : "risk";
  return (
    <Container>
      <PageHeader
        eyebrow="Community Database"
        title="Reported fraud accounts"
        description="A shared, searchable record of fraud UPI IDs, phone numbers, and links. Every report raises the risk score and protects the next person."
      />
      <CommunityView q={q} sort={sortMode} />
    </Container>
  );
}
