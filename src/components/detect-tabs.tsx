"use client";

import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Analyzer } from "@/components/analyzer";
import { Scan } from "@/components/scan";
import { Guard } from "@/components/guard";
import { MessageSquareText, QrCode, PhoneCall } from "lucide-react";

export function DetectTabs() {
  return (
    <Tabs defaultValue="message" className="flex w-full flex-col gap-6">
      <TabsList className="h-11 w-full max-w-lg p-1">
        <TabsTrigger value="message" className="gap-1.5">
          <MessageSquareText className="size-4" strokeWidth={2} />
          Message
        </TabsTrigger>
        <TabsTrigger value="scan" className="gap-1.5">
          <QrCode className="size-4" strokeWidth={2} />
          Scan
        </TabsTrigger>
        <TabsTrigger value="call" className="gap-1.5">
          <PhoneCall className="size-4" strokeWidth={2} />
          Live call
        </TabsTrigger>
      </TabsList>

      <TabsContent value="message">
        <Analyzer />
      </TabsContent>
      <TabsContent value="scan">
        <Scan />
      </TabsContent>
      <TabsContent value="call">
        <Guard />
      </TabsContent>
    </Tabs>
  );
}
