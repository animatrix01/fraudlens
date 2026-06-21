"use client";

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Bar, BarChart, CartesianGrid, XAxis } from "recharts";

const config = {
  n: { label: "Reports", color: "var(--color-ink)" },
} satisfies ChartConfig;

export function TrendChart({ data }: { data: { day: string; n: number }[] }) {
  const formatted = data.map((d) => ({
    ...d,
    label: new Date(d.day).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
    }),
  }));

  return (
    <ChartContainer config={config} className="h-56 w-full">
      <BarChart data={formatted} margin={{ left: 0, right: 0, top: 8 }}>
        <CartesianGrid vertical={false} stroke="var(--color-line)" />
        <XAxis
          dataKey="label"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          minTickGap={16}
          tick={{ fill: "var(--color-muted)", fontSize: 12 }}
        />
        <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
        <Bar dataKey="n" fill="var(--color-n)" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ChartContainer>
  );
}
