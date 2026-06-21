"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ArrowDownUp } from "lucide-react";

export function CommunitySort({ current }: { current: "risk" | "newest" }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const toggle = () => {
    const params = new URLSearchParams(searchParams.toString());
    const next = current === "newest" ? "risk" : "newest";
    if (next === "risk") {
      params.delete("sort");
    } else {
      params.set("sort", next);
    }
    // preserve community tab when inside intel hub
    if (pathname === "/intel") params.set("tab", "community");
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname);
  };

  return (
    <Button onClick={toggle} variant="default" size="sm" className="shrink-0 gap-1.5">
      <ArrowDownUp className="size-3.5" strokeWidth={2} />
      {current === "newest" ? "Top risk first" : "Newest first"}
    </Button>
  );
}
