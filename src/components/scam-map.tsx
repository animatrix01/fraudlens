"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

const Inner = dynamic(() => import("./scam-map-inner"), {
  ssr: false,
  loading: () => <Skeleton className="h-80 w-full" />,
});

export function ScamMap({ data }: { data: { city: string; count: number }[] }) {
  return (
    <div className="h-80 w-full overflow-hidden rounded-xl border border-line">
      <Inner data={data} />
    </div>
  );
}
