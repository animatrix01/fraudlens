"use client";

import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Mic, ShieldCheck, ShieldAlert, ShieldX } from "lucide-react";
import type { RiskBand } from "@/lib/utils";

const BARS = [0.45, 0.8, 1, 0.6, 0.95, 0.5, 0.85, 0.65];

const THEME: Record<
  RiskBand,
  { orb: string; ring: string; glow: string; chip: string; label: string; icon: typeof ShieldCheck }
> = {
  safe: {
    orb: "from-emerald-400 via-emerald-500 to-teal-500",
    ring: "border-emerald-400/40",
    glow: "from-emerald-400 to-teal-500",
    chip: "text-emerald-700",
    label: "Listening · safe",
    icon: ShieldCheck,
  },
  caution: {
    orb: "from-amber-400 via-amber-500 to-orange-500",
    ring: "border-amber-400/50",
    glow: "from-amber-400 to-orange-500",
    chip: "text-amber-700",
    label: "Suspicious…",
    icon: ShieldAlert,
  },
  danger: {
    orb: "from-red-500 via-rose-500 to-red-600",
    ring: "border-red-500/50",
    glow: "from-red-500 to-rose-600",
    chip: "text-red-700",
    label: "Fraud detected",
    icon: ShieldX,
  },
};

// Auto-demo: cycles calm → suspicious → fraud → calm so the landing shows the idea.
const CYCLE: RiskBand[] = ["safe", "safe", "caution", "danger", "danger", "safe"];

export function VoiceOrb({
  state = "safe",
  demo = false,
  size = "lg",
}: {
  state?: RiskBand;
  demo?: boolean;
  size?: "lg" | "sm";
}) {
  const [demoBand, setDemoBand] = useState<RiskBand>("safe");

  useEffect(() => {
    if (!demo) return;
    let i = 0;
    const id = setInterval(() => {
      i = (i + 1) % CYCLE.length;
      setDemoBand(CYCLE[i]);
    }, 1600);
    return () => clearInterval(id);
  }, [demo]);

  const band = demo ? demoBand : state;
  const t = THEME[band];
  const Icon = t.icon;
  const danger = band === "danger";
  const box = size === "lg" ? "size-72 sm:size-80" : "size-44";
  const core = size === "lg" ? "size-44 sm:size-48" : "size-28";
  const ringBase = size === "lg" ? "size-44" : "size-28";

  return (
    <div className={`relative flex items-center justify-center ${box}`}>
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border ${t.ring} ${ringBase}`}
          animate={{ scale: [1, 2.1], opacity: [0.5, 0] }}
          transition={{
            duration: danger ? 1.6 : 3,
            repeat: Infinity,
            delay: i * (danger ? 0.5 : 1),
            ease: "easeOut",
          }}
        />
      ))}

      <div
        className={`absolute rounded-full bg-gradient-to-br ${t.glow} opacity-30 blur-3xl ${core}`}
      />

      <motion.div
        className={`relative flex items-center justify-center rounded-full bg-gradient-to-br ${t.orb} shadow-2xl ${core}`}
        animate={{ scale: danger ? [1, 1.07, 1] : [1, 1.04, 1] }}
        transition={{
          duration: danger ? 1 : 2.4,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      >
        <div className="absolute inset-1 rounded-full bg-gradient-to-tr from-white/0 via-white/10 to-white/30" />
        <div className="flex h-14 items-end gap-1.5">
          {BARS.map((peak, i) => (
            <motion.span
              key={i}
              className="w-1.5 rounded-full bg-white/95"
              animate={{ height: [8, peak * (danger ? 56 : 46), 8] }}
              transition={{
                duration: (danger ? 0.5 : 0.9) + (i % 3) * 0.2,
                repeat: Infinity,
                ease: "easeInOut",
                delay: i * 0.08,
              }}
            />
          ))}
        </div>
      </motion.div>

      {size === "lg" && (
        <>
          <div className="absolute bottom-4 right-6 flex size-12 items-center justify-center rounded-2xl border border-line bg-surface shadow-lg">
            <Mic className={`size-5 ${t.chip}`} strokeWidth={1.75} />
          </div>
          <motion.div
            key={band}
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="absolute left-2 top-6 flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink shadow-lg"
          >
            <Icon className={`size-3.5 ${t.chip}`} strokeWidth={2} />
            {t.label}
          </motion.div>
        </>
      )}
    </div>
  );
}
