import { Suspense } from "react";
import ProviderCostReviewPage from "@/provider-cost-review";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <ProviderCostReviewPage />
    </Suspense>
  );
}
