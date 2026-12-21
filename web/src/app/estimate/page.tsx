import { Suspense } from "react";
import type { Metadata } from "next";
import { MultiStepEstimator } from "@/components/forms/MultiStepEstimator";

export const metadata: Metadata = {
  title: "Estimate a Used Car",
  description:
    "Step-by-step used car advertised price estimator with optional MSRP, VIN, and ZIP details.",
};

export default function EstimatePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-12 text-sm text-ink-muted">
          Loading estimator…
        </div>
      }
    >
      <MultiStepEstimator />
    </Suspense>
  );
}
