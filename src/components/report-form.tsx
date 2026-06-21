"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { submitReport } from "@/app/community/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { InputKind } from "@/lib/risk";
import { toast } from "sonner";
import { Plus, X, Loader2, AtSign, Phone, Link2 } from "lucide-react";

const KINDS: { kind: InputKind; label: string; icon: typeof AtSign }[] = [
  { kind: "upi", label: "UPI ID", icon: AtSign },
  { kind: "phone", label: "Phone", icon: Phone },
  { kind: "url", label: "Link", icon: Link2 },
];

const CATEGORIES: [string, string][] = [
  ["fake_kyc", "Fake KYC"],
  ["lottery", "Lottery / prize"],
  ["impersonation", "Bank impersonation"],
  ["loan_app", "Loan app"],
  ["electricity_bill", "Electricity bill"],
  ["job_scam", "Job scam"],
  ["courier_scam", "Courier / customs"],
  ["refund_scam", "Refund scam"],
  ["qr_debit", "QR / collect debit"],
  ["other", "Other"],
];

export function ReportForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<InputKind>("upi");
  const [value, setValue] = useState("");
  const [category, setCategory] = useState("fake_kyc");
  const [city, setCity] = useState("");
  const [evidence, setEvidence] = useState("");
  const [pending, startTransition] = useTransition();

  function reset() {
    setValue("");
    setCity("");
    setEvidence("");
    setCategory("fake_kyc");
    setKind("upi");
  }

  function submit() {
    startTransition(async () => {
      const res = await submitReport({ kind, value, category, city, evidence });
      if (res.ok) {
        toast.success("Report added", {
          description: `${res.value} is now in the community database.`,
        });
        reset();
        setOpen(false);
        router.refresh();
      } else {
        toast.error("Could not add report", { description: res.error });
      }
    });
  }

  if (!open) {
    return (
      <Button className="px-4" onClick={() => setOpen(true)}>
        <Plus className="size-4" strokeWidth={1.75} />
        Report fraud
      </Button>
    );
  }

  return (
    <Card className="w-full p-5">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-ink">Report a fraud account</h3>
        <button
          onClick={() => setOpen(false)}
          className="text-faint transition-colors hover:text-ink"
          aria-label="Close"
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="mt-4 space-y-4">
        <div>
          <Label className="mb-1.5 text-xs text-muted-foreground">Type</Label>
          <div className="flex gap-2">
            {KINDS.map(({ kind: k, label, icon: Icon }) => (
              <button
                key={k}
                onClick={() => setKind(k)}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm transition-colors",
                  kind === k
                    ? "border-ink bg-ink text-paper"
                    : "border-line bg-surface text-ink-soft hover:bg-surface-muted",
                )}
              >
                <Icon className="size-3.5" strokeWidth={1.75} />
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="value" className="mb-1.5 text-xs text-muted-foreground">
              {kind === "upi"
                ? "UPI ID"
                : kind === "phone"
                  ? "Phone number"
                  : "Link / domain"}
            </Label>
            <Input
              id="value"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={
                kind === "upi"
                  ? "scammer@oksbi"
                  : kind === "phone"
                    ? "+91 98765 43210"
                    : "http://fake-site.in"
              }
            />
          </div>
          <div>
            <Label htmlFor="category" className="mb-1.5 text-xs text-muted-foreground">
              Category
            </Label>
            <select
              id="category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {CATEGORIES.map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="city" className="mb-1.5 text-xs text-muted-foreground">
              City <span className="text-faint">(optional)</span>
            </Label>
            <Input
              id="city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Jabalpur"
            />
          </div>
        </div>

        <div>
          <Label htmlFor="evidence" className="mb-1.5 text-xs text-muted-foreground">
            What happened <span className="text-faint">(optional)</span>
          </Label>
          <Textarea
            id="evidence"
            value={evidence}
            onChange={(e) => setEvidence(e.target.value)}
            placeholder="Briefly describe the scam message or call..."
            className="min-h-20 resize-none"
          />
        </div>

        <div className="flex items-center gap-2">
          <Button
            className="px-4"
            disabled={pending || !value.trim()}
            onClick={submit}
          >
            {pending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Plus className="size-4" strokeWidth={1.75} />
            )}
            Submit report
          </Button>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            Cancel
          </Button>
        </div>
      </div>
    </Card>
  );
}
