import Link from "next/link";
import { ShieldCheck, ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const columns: { title: string; links: [string, string][] }[] = [
  {
    title: "Detect",
    links: [
      ["Message check", "/detect"],
      ["Scan QR / screenshot", "/detect"],
      ["Live Guard", "/detect"],
    ],
  },
  {
    title: "Intelligence",
    links: [
      ["Scam Radar", "/intel"],
      ["Community DB", "/intel"],
      ["Call sessions", "/sessions"],
      ["Public API", "/developers"],
    ],
  },
  {
    title: "Protects",
    links: [
      ["Parents & seniors", "/detect"],
      ["Students", "/detect"],
      ["Small businesses", "/intel"],
      ["First-time UPI users", "/detect"],
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="mt-24 bg-surface-muted">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        {/* CTA — 3D pop card */}
        <div className="flex flex-col items-start justify-between gap-6 rounded-3xl border-2 border-border bg-surface p-8 shadow-pop-lg sm:flex-row sm:items-center">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-ink">
              Stop the next scam before it happens.
            </h2>
            <p className="mt-2 text-muted-foreground">
              Check a message, scan a QR, or guard a live call — in seconds.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/detect" className={cn(buttonVariants({ size: "lg" }), "px-4")}>
              <ArrowRight className="size-4" strokeWidth={2} />
              Check for fraud
            </Link>
            <Link
              href="/intel"
              className={cn(buttonVariants({ variant: "outline", size: "lg" }), "px-4")}
            >
              See the network
            </Link>
          </div>
        </div>

        {/* Columns */}
        <div className="mt-14 grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div className="max-w-xs">
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-lg bg-teal text-black shadow-pop-sm">
                <ShieldCheck className="size-4" strokeWidth={2.5} />
              </span>
              <span className="text-lg font-bold tracking-tight text-ink">
                FraudLens
              </span>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              India&apos;s fraud-intelligence layer — detect, explain, report, and
              protect, before the money leaves.
            </p>
            <div className="mt-5 inline-flex items-center gap-2 rounded-full border-2 border-border bg-teal-bg px-3 py-1.5 text-xs font-semibold text-ink">
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-teal opacity-70" />
                <span className="relative inline-flex size-2 rounded-full bg-teal" />
              </span>
              All systems operational
            </div>

            <div className="mt-6">
              <p className="text-xs font-bold uppercase tracking-wider text-teal">
                Team Code Wizards
              </p>
              <p className="mt-1.5 text-sm font-medium text-ink-soft">
                Animesh Thakur · Divyansh Sharma
              </p>
            </div>
          </div>

          {columns.map((col) => (
            <div key={col.title}>
              <h3 className="text-xs font-bold uppercase tracking-wider text-faint">
                {col.title}
              </h3>
              <ul className="mt-4 space-y-2.5">
                {col.links.map(([label, href], i) => (
                  <li key={`${label}-${i}`}>
                    <Link
                      href={href}
                      className="text-sm text-muted-foreground transition-colors hover:text-teal"
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom bar */}
      <div>
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 pb-8 text-xs text-faint sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span>Built for a hackathon in Jabalpur, Madhya Pradesh.</span>
          <span className="font-semibold tracking-wide text-muted-foreground">
            PROTECT · PREDICT · PREVENT
          </span>
        </div>
      </div>
    </footer>
  );
}
