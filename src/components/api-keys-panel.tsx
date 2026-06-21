"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createKeyAction } from "@/app/developers/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { timeAgo } from "@/lib/utils";
import { toast } from "sonner";
import { Key, Plus, Copy, Check, Loader2, TriangleAlert } from "lucide-react";

type KeyRow = {
  id: string;
  name: string;
  prefix: string;
  rateLimit: number;
  calls: number;
  createdAt: Date | string;
};

export function ApiKeysPanel({ keys }: { keys: KeyRow[] }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [newKey, setNewKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, startTransition] = useTransition();

  function create() {
    startTransition(async () => {
      const res = await createKeyAction(name);
      if (res.ok && res.key) {
        setNewKey(res.key);
        setName("");
        router.refresh();
      } else {
        toast.error("Could not create key", { description: res.error });
      }
    });
  }

  function copy() {
    if (!newKey) return;
    navigator.clipboard.writeText(newKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <Card className="p-5">
      <h3 className="text-sm font-semibold text-ink">API keys</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        Create a key to call the public endpoint. The full key is shown once.
      </p>

      <div className="mt-4 flex gap-2">
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Key name (e.g. my-app)"
          className="h-9"
        />
        <Button className="px-4" disabled={pending} onClick={create}>
          {pending ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Plus className="size-4" strokeWidth={1.75} />
          )}
          Create
        </Button>
      </div>

      {newKey && (
        <div className="mt-4 rounded-lg border border-caution/30 bg-caution-bg p-3">
          <div className="flex items-center gap-1.5 text-xs font-medium text-caution">
            <TriangleAlert className="size-3.5" strokeWidth={2} />
            Copy this now — it won&apos;t be shown again
          </div>
          <div className="mt-2 flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded bg-surface px-2 py-1.5 font-mono text-sm text-ink">
              {newKey}
            </code>
            <Button variant="secondary" size="sm" onClick={copy}>
              {copied ? (
                <Check className="size-3.5" strokeWidth={2} />
              ) : (
                <Copy className="size-3.5" strokeWidth={1.75} />
              )}
            </Button>
          </div>
        </div>
      )}

      <div className="mt-5 divide-y divide-line border-t border-line">
        {keys.length === 0 ? (
          <p className="py-4 text-sm text-muted-foreground">No keys yet.</p>
        ) : (
          keys.map((k) => (
            <div key={k.id} className="flex items-center gap-3 py-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-ink-soft">
                <Key className="size-4" strokeWidth={1.75} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink">{k.name}</p>
                <p className="truncate font-mono text-xs text-muted-foreground">
                  {k.prefix}… · created {timeAgo(k.createdAt)}
                </p>
              </div>
              <div className="text-right text-xs text-muted-foreground">
                <p className="tabular-nums text-ink">{k.calls} calls</p>
                <p>{k.rateLimit}/min</p>
              </div>
            </div>
          ))
        )}
      </div>
    </Card>
  );
}
