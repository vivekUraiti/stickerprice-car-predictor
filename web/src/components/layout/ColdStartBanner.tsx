"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { subscribeColdStart } from "@/lib/api";

export function ColdStartBanner() {
  const [waking, setWaking] = useState(false);

  useEffect(() => {
    return subscribeColdStart(setWaking);
  }, []);

  if (!waking) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-b border-frame bg-signal px-4 py-2 text-sm font-medium text-[#1C2126]"
    >
      <div className="mx-auto flex max-w-7xl items-center gap-2">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        <span>
          Waking up the pricing model. Free-tier servers pause when idle—your
          first request can take a few seconds.
        </span>
      </div>
    </div>
  );
}
