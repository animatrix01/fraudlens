import Link from "next/link";
import {
  Radar,
  Database,
  MessageSquareText,
  QrCode,
  PhoneCall,
  ScanFace,
  ArrowRight,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { VoiceOrb } from "@/components/voice-orb";
import { DetectTabs } from "@/components/detect-tabs";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { RadarView } from "@/components/radar-view";
import { CommunityView } from "@/components/community-view";
import { DevelopersView } from "@/components/developers-view";

export const dynamic = "force-dynamic";

const capabilities = [
  { icon: MessageSquareText, title: "Message check", body: "Intent, urgency, look-alike links." },
  { icon: QrCode, title: "QR & screenshot", body: "Decode QR, OCR scam screenshots." },
  { icon: PhoneCall, title: "Live call guard", body: "Real-time warnings + SMS alerts." },
  { icon: ScanFace, title: "Deepfake check", body: "Flag AI-generated voice & images." },
  { icon: Database, title: "Community network", body: "Crowd-reported fraud accounts." },
  { icon: Radar, title: "Scam radar", body: "Trends + Madhya Pradesh hotspots." },
];

const steps = [
  { n: "01", title: "Bring anything suspicious", body: "A message, link, UPI ID, QR, screenshot, or live call. No app to install." },
  { n: "02", title: "We read it like an analyst", body: "Language intent, payee reputation, and known fraud networks — into one explainable score." },
  { n: "03", title: "You get a plain answer", body: "What it is, why, and what to do. Report it, and the whole network learns." },
];

function SectionHeader({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="mb-8">
      <p className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-teal">
        {eyebrow}
      </p>
      <h2 className="text-3xl font-bold tracking-tight text-ink">{title}</h2>
      <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-muted-foreground">
        {description}
      </p>
    </div>
  );
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; tab?: string; sort?: string }>;
}) {
  const { q = "", tab, sort } = await searchParams;
  const sortMode: "risk" | "newest" = sort === "newest" ? "newest" : "risk";
  const intelTab = tab ?? (q ? "community" : "radar");

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      {/* Hero */}
      <section className="border-b border-line py-16 sm:py-24">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div className="order-2 animate-in fade-in slide-in-from-bottom-3 duration-700 lg:order-1">
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border-2 border-border bg-surface px-3 py-1 text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground shadow-pop-sm">
              <span className="size-1.5 rounded-full bg-teal" />
              Fraud intelligence platform
            </p>
            <h1 className="text-4xl font-bold leading-[1.05] tracking-tight text-ink sm:text-5xl">
              Catch the <span className="text-danger">scam</span> before the money
              leaves.
            </h1>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-muted-foreground">
              FraudLens reads any message, link, UPI ID, screenshot, or live call —
              and turns <span className="font-semibold text-danger">red</span> the
              instant it spots fraud, telling you exactly what to do.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/#detect" className={cn(buttonVariants({ size: "lg" }), "px-4")}>
                <ArrowRight className="size-4" strokeWidth={2} />
                Check for fraud
              </Link>
              <Link
                href="/#intel"
                className={cn(buttonVariants({ variant: "outline", size: "lg" }), "px-4")}
              >
                <Radar className="size-4" strokeWidth={2} />
                See the network
              </Link>
            </div>

            <dl className="mt-12 grid max-w-md grid-cols-3 gap-6 border-t border-line pt-6">
              {[
                ["₹22,167 Cr", "lost to fraud (FY24)"],
                ["13 L+", "fraud cases"],
                ["300 M+", "UPI users"],
              ].map(([value, label]) => (
                <div key={label}>
                  <dt className="text-2xl font-bold tabular-nums text-ink">{value}</dt>
                  <dd className="mt-1 text-xs leading-snug text-muted-foreground">
                    {label}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="order-1 flex justify-center animate-in fade-in duration-1000 lg:order-2 lg:justify-end">
            <VoiceOrb demo size="lg" />
          </div>
        </div>
      </section>

      {/* Capabilities */}
      <section className="py-16">
        <h2 className="text-2xl font-bold tracking-tight text-ink">
          Everything in one place
        </h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {capabilities.map(({ icon: Icon, title, body }) => (
            <div
              key={title}
              className="group flex items-start gap-4 rounded-2xl border-2 border-border bg-surface p-5 transition-all duration-200 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-pop"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-teal-bg text-teal transition-colors">
                <Icon className="size-5" strokeWidth={2} />
              </span>
              <div>
                <h3 className="text-[15px] font-semibold text-ink">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  {body}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Detect */}
      <section id="detect" className="scroll-mt-24 border-t border-line py-16">
        <SectionHeader
          eyebrow="Detect"
          title="Check anything for fraud"
          description="Check a message, scan a QR / screenshot / recording, or guard a live call — each explained in plain words, with the community database behind it."
        />
        <DetectTabs />
      </section>

      {/* Intelligence */}
      <section id="intel" className="scroll-mt-24 border-t border-line py-16">
        <SectionHeader
          eyebrow="Intelligence"
          title="The fraud network"
          description="Live signal from across the network — the Scam Radar dashboard, and the searchable community database of reported accounts."
        />
        <Tabs defaultValue={intelTab} className="flex flex-col gap-6">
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
      </section>

      {/* API */}
      <section id="api" className="scroll-mt-24 border-t border-line py-16">
        <SectionHeader
          eyebrow="Developers"
          title="Public fraud-check API"
          description="Plug FraudLens into your own app or checkout — a keyed, rate-limited “is this safe?” endpoint that answers in milliseconds."
        />
        <DevelopersView />
      </section>

      {/* How it works */}
      <section className="border-t border-line py-16">
        <h2 className="text-2xl font-bold tracking-tight text-ink">How it works</h2>
        <div className="mt-10 grid gap-10 sm:grid-cols-3">
          {steps.map(({ n, title, body }) => (
            <div key={n}>
              <span className="flex size-9 items-center justify-center rounded-xl bg-teal text-sm font-bold text-black">
                {n}
              </span>
              <h3 className="mt-4 text-base font-semibold text-ink">{title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
                {body}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
