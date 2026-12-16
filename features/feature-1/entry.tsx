"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { clientEnv } from "@/shared/config/env";
import { formatPaise } from "@/shared/lib/money";
import { Card } from "@/shared/ui/primitives/card";
import { Skeleton } from "@/shared/ui/primitives/skeleton";
import { MenuUploader, type ScanPhase } from "@/features/feature-1/components/menu-uploader";
import { ScanHistory } from "@/features/feature-1/components/scan-history";
import { ScanResults } from "@/features/feature-1/components/scan-results";
import { prepareMenuImage, type PreparedMenuImage } from "@/features/feature-1/lib/image";
import {
  findCachedScan,
  readScanHistory,
  saveScanHistory,
  type ScanHistoryEntry,
} from "@/features/feature-1/lib/local-history";
import type { StoredScanResult } from "@/features/feature-1/lib/schema";
import { analyzeMenuImage } from "@/features/feature-1/server/analyze-menu";

export default function MessPassEntry({ subpath }: { subpath: string[] }) {
  const [phase, setPhase] = useState<ScanPhase>("idle");
  const [progress, setProgress] = useState(0);
  const [image, setImage] = useState<PreparedMenuImage | null>(null);
  const [result, setResult] = useState<StoredScanResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<ScanHistoryEntry[]>([]);
  const historyFirst = subpath[0] === "history";

  useEffect(() => {
    const frame = requestAnimationFrame(() => setHistory(readScanHistory()));
    return () => cancelAnimationFrame(frame);
  }, []);

  const handleFile = async (file: File) => {
    setPhase("preparing");
    setProgress(0);
    setImage(null);
    setResult(null);
    setError(null);
    try {
      const prepared = await prepareMenuImage(file, setProgress);
      setImage(prepared);
      setPhase("ready");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The photo could not be prepared.");
      setPhase("error");
    }
  };

  const scan = async (forceRefresh = false) => {
    if (!image) return;
    setPhase("analyzing");
    setError(null);
    if (!forceRefresh) {
      setResult(null);
    }

    if (!forceRefresh) {
      const cached = findCachedScan(image.hash);
      if (cached) {
        setResult(cached);
        setPhase("complete");
        return;
      }
    }

    try {
      const now = new Date();
      const response = await analyzeMenuImage({
        imageDataUrl: image.dataUrl,
        imageHash: image.hash,
        localMinutes: now.getHours() * 60 + now.getMinutes(),
        forceRefresh,
      });
      if (!response.ok) {
        setError(response.error.message);
        setPhase("error");
        return;
      }
      setResult(response.result);
      setHistory(saveScanHistory(response.result));
      setPhase("complete");
    } catch {
      setError("The scan was interrupted. Check your connection and retry; your preview is safe.");
      setPhase("error");
    }
  };

  const retake = () => {
    setImage(null);
    setResult(null);
    setError(null);
    setProgress(0);
    setPhase("idle");
  };

  const selectHistory = (selected: StoredScanResult) => {
    setImage(null);
    setError(null);
    setResult(selected);
    setPhase("complete");
  };

  const historySection = <ScanHistory entries={history} onSelect={selectHistory} />;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl">
          <div className="flex flex-wrap gap-2">
            <span className="rounded-pill bg-primary-soft px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-primary-strong">MessPass</span>
            <span className="rounded-pill border border-border bg-surface-raised px-3 py-1 text-[11px] font-medium text-muted">
              ≤ {formatPaise(clientEnv.escapeMaxPricePaise)} · ≤ {clientEnv.escapeMaxEtaMinutes} min
            </span>
          </div>
          <h1 className="mt-3 text-3xl font-black tracking-tight">Escape the predictable plate.</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted sm:text-base">
            Scan the mess menu. We score the weakest meal window and find exactly three nearby dishes worth ordering together.
          </p>
        </div>
        <Link href={historyFirst ? "/messpass" : "/messpass/history"} className="rounded-pill border border-border bg-surface-raised px-4 py-2 text-sm font-semibold text-muted hover:border-primary/40 hover:text-primary-strong">
          {historyFirst ? "Scan menu" : "History"}
        </Link>
      </header>

      {historyFirst ? historySection : null}

      <MenuUploader
        image={image}
        phase={phase}
        progress={progress}
        error={error}
        onFile={handleFile}
        onScan={() => void scan()}
        onRetake={retake}
      />

      {phase === "analyzing" && !result ? (
        <section className="space-y-4" aria-label="Analyzing mess menu">
          <Card className="space-y-3 p-5">
            <Skeleton className="h-4 w-36" label="Loading meal window" />
            <Skeleton className="h-7 w-64" label="Loading mess verdict" />
            <Skeleton className="h-4 w-48" label="Loading identified items" />
          </Card>
          <div className="grid gap-3 lg:grid-cols-3">
            {[0, 1, 2].map((slot) => (
              <Card key={slot} className="space-y-3 p-4">
                <Skeleton className="h-6 w-20" label="Loading deal badge" />
                <Skeleton className="h-6 w-44" label="Loading dish name" />
                <Skeleton className="h-4 w-32" label="Loading restaurant name" />
                <Skeleton className="h-10 w-full" label="Loading order action" />
              </Card>
            ))}
          </div>
        </section>
      ) : null}

      {result ? (
        <ScanResults
          result={result}
          retrying={phase === "analyzing"}
          onRetry={image ? () => void scan(true) : undefined}
        />
      ) : null}

      {!historyFirst ? historySection : null}
    </div>
  );
}
