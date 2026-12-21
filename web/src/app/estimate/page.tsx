import { Suspense } from "react";
import type { Metadata } from "next";
import { EstimateMarketRouter } from "@/components/forms/EstimateMarketRouter";

export const metadata: Metadata = {
  title: "Estimate a Used Car",
  description:
    "Dual-market used car advertised price estimator: USA Monroney Window Sticker ($ USD, miles) and Russia ПТС Technical Spec Passport (₽ RUB, km).",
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
      <EstimateMarketRouter />
    </Suspense>
  );
}
