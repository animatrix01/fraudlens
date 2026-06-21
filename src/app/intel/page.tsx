import { Container, PageHeader } from "@/components/primitives";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { RadarView } from "@/components/radar-view";
import { CommunityView } from "@/components/community-view";
import { Radar, Database } from "lucide-react";

export const metadata = { title: "Intelligence — FraudLens" };
export const dynamic = "force-dynamic";

export default async function IntelPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; tab?: string; sort?: string }>;
}) {
  const { q = "", tab, sort } = await searchParams;
  const active = tab ?? (q ? "community" : "radar");
  const sortMode: "risk" | "newest" = sort === "newest" ? "newest" : "risk";

  return (
    <Container>
      <PageHeader
        eyebrow="Intelligence"
        title="The fraud network"
        description="Live signal from across the network — the Scam Radar dashboard, and the searchable community database of reported accounts."
      />
      <Tabs defaultValue={active} className="flex flex-col gap-6">
        <TabsList className="h-11 w-full max-w-md p-1">
          <TabsTrigger value="radar" className="gap-1.5">
            <Radar className="size-4" strokeWidth={2} />
            Scam Radar
          </TabsTrigger>
          <TabsTrigger value="community" className="gap-1.5">
            <Database className="size-4" strokeWidth={2} />
            Community DB
          </TabsTrigger>
        </TabsList>

        <TabsContent value="radar">
          <RadarView />
        </TabsContent>
        <TabsContent value="community">
          <CommunityView q={q} sort={sortMode} />
        </TabsContent>
      </Tabs>
    </Container>
  );
}
