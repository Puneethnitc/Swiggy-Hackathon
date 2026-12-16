"use client";

import { useState } from "react";
import { Card } from "@/shared/ui/primitives/card";
import { UploadView } from "@/features/feature-1/views/upload";
import { ResultsView } from "@/features/feature-1/views/results";
import type { AnalyzeResult } from "@/features/feature-1/lib/types";

export default function MessPassEntry({
  subpath,
}: {
  subpath: string[];
}) {
  const [result, setResult] = useState<AnalyzeResult | null>(null);

  if (subpath.length >= 1 && subpath[0] === "results" && result) {
    return <ResultsView result={result} onRescan={() => setResult(null)} />;
  }

  return (
    <div className="space-y-5 max-w-2xl">
      <h2 className="text-lg font-bold text-ink">MessPass</h2>
      <p className="mt-1 text-sm text-muted">
        Scan a mess menu photo to get three sub-₹120 escape deals.
      </p>
      {result ? (
        <Card className="bg-surface-raised">
          <p className="text-sm text-muted">
            A menu was already scanned. Upload another photo to replace it.
          </p>
        </Card>
      ) : null}
      <UploadView onDone={setResult} />
    </div>
  );
}
