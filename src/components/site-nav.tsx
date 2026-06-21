"use client";

import Link from "next/link";
import { ShieldCheck, Crosshair, Radar, Code2 } from "lucide-react";

const links = [
  { href: "/#detect", label: "Detect", icon: Crosshair },
  { href: "/#intel", label: "Intelligence", icon: Radar },
  { href: "/#api", label: "API", icon: Code2 },
];

export function SiteNav() {
  return (
    <div className="pointer-events-none sticky top-0 z-50 flex justify-center px-3 pt-3 sm:pt-4">
      <header className="pointer-events-auto flex w-full max-w-3xl items-center justify-between gap-2 rounded-2xl border-2 border-border bg-surface/80 p-1.5 pl-2.5 shadow-pop backdrop-blur-md">
        <Link
          href="/"
          className="flex items-center gap-2 rounded-xl px-2 py-1.5 transition-colors hover:bg-surface-muted"
        >
          <span className="flex size-7 items-center justify-center rounded-lg bg-teal text-black">
            <ShieldCheck className="size-4" strokeWidth={2.5} />
          </span>
          <span className="hidden text-[15px] font-bold tracking-tight text-ink sm:inline">
            FraudLens
          </span>
        </Link>

        <nav className="flex items-center gap-1">
          {links.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              title={label}
              className="flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium text-muted-foreground transition-all hover:bg-teal-bg hover:text-ink"
            >
              <Icon className="size-4" strokeWidth={2} />
              <span className="hidden sm:inline">{label}</span>
            </Link>
          ))}
        </nav>
      </header>
    </div>
  );
}
