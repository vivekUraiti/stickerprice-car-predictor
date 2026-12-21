import { Suspense } from "react";
import type { Metadata } from "next";
import { WhatIfClient } from "@/components/charts/WhatIfClient";

export const metadata: Metadata = {
  title: "What-If Price Curves",
  description: "Explore how mileage and model year affect estimated advertised used car prices.",
};

export default function WhatIfPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-12 text-sm text-ink-muted">
          Loading curve explorer…
        </div>
      }
    >
      <WhatIfClient />
    </Suspense>
  );
}
