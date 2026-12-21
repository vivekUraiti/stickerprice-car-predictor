"use client";

import { useMarket } from "@/lib/MarketContext";
import { MultiStepEstimator } from "./MultiStepEstimator";
import { RussiaPassportEstimator } from "./RussiaPassportEstimator";

export function EstimateMarketRouter() {
  const { isRussia } = useMarket();
  if (isRussia) {
    return <RussiaPassportEstimator mode="full" />;
  }
  return <MultiStepEstimator />;
}
