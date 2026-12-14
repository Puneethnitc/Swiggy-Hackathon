"use client";

import Image from "next/image";
import { useRef, type ChangeEvent } from "react";
import { Button } from "@/shared/ui/primitives/button";
import { Card } from "@/shared/ui/primitives/card";
import { ErrorState } from "@/shared/ui/primitives/error-state";
import type { PreparedMenuImage } from "@/features/feature-1/lib/image";

export type ScanPhase =
  | "idle"
  | "preparing"
  | "ready"
  | "analyzing"
  | "complete"
  | "error";

interface MenuUploaderProps {
  image: PreparedMenuImage | null;
  phase: ScanPhase;
  progress: number;
  error: string | null;
  onFile(file: File): Promise<void>;
  onScan(): void;
  onRetake(): void;
}

function fileSize(bytes: number): string {
  return bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function MenuUploader({
  image,
  phase,
  progress,
  error,
  onFile,
  onScan,
  onRetake,
}: MenuUploaderProps) {
  const cameraInput = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const busy = phase === "preparing" || phase === "analyzing";

  const pick = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) void onFile(file);
  };

  return (
    <Card className="overflow-hidden p-4 sm:p-5">
      <input
        ref={cameraInput}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={pick}
        disabled={busy}
        aria-label="Capture mess menu"
      />
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={pick}
        disabled={busy}
        aria-label="Choose mess menu photo"
      />

      {!image ? (
        <div className="text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-primary-soft text-2xl" aria-hidden="true">
            ▦
          </span>
          <h2 className="mt-3 text-lg font-semibold">Snap today&apos;s mess menu</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted">
            Use a clear, well-lit photo. We resize it on your device before anything is uploaded.
          </p>
          <div className="mt-5 grid gap-2 sm:flex sm:justify-center">
            <Button onClick={() => cameraInput.current?.click()} disabled={busy}>
              Use camera
            </Button>
            <Button variant="secondary" onClick={() => fileInput.current?.click()} disabled={busy}>
              Choose photo
            </Button>
          </div>
          <p className="mt-3 text-xs text-muted">JPG or PNG · max 1600px · under 1.5MB after compression</p>
        </div>
      ) : (
        <div>
          <div className="relative overflow-hidden rounded-xl border border-border bg-surface">
            <Image
              src={image.dataUrl}
              alt="Preview of the selected mess menu"
              width={image.width}
              height={image.height}
              unoptimized
              sizes="(max-width: 768px) 100vw, 720px"
              className="h-52 w-full object-contain sm:h-64"
            />
            <span className="absolute right-2 top-2 rounded-pill bg-ink/75 px-2.5 py-1 text-[11px] font-medium text-white">
              {image.width}×{image.height} · {fileSize(image.bytes)}
            </span>
          </div>

          {phase === "preparing" ? (
            <div className="mt-4" aria-live="polite">
              <div className="flex justify-between text-xs font-medium text-muted">
                <span>Compressing on your device…</span>
                <span>{progress}%</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-pill bg-border" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
                <div className="h-full rounded-pill bg-primary transition-[width]" style={{ width: `${progress}%` }} />
              </div>
            </div>
          ) : null}

          {phase === "analyzing" ? (
            <div className="mt-4" role="status">
              <div className="flex items-center justify-between gap-3 text-sm font-medium">
                <span>Reading the menu and finding your escapes…</span>
                <span className="text-xs text-muted">Usually seconds</span>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-pill bg-border">
                <div className="h-full w-2/3 animate-pulse rounded-pill bg-primary" />
              </div>
            </div>
          ) : null}

          <div className="mt-4 grid gap-2 sm:flex">
            <Button onClick={onScan} disabled={busy} className="w-full sm:w-auto">
              {phase === "analyzing" ? "Scanning…" : "Find today’s escape"}
            </Button>
            <Button variant="secondary" onClick={onRetake} disabled={busy} className="w-full sm:w-auto">
              Retake
            </Button>
          </div>
        </div>
      )}

      {phase === "preparing" && !image ? (
        <p className="mt-4 text-center text-sm text-muted" role="status">Preparing photo… {progress}%</p>
      ) : null}
      {error ? (
        <ErrorState
          className="mt-4"
          title={image ? "Scan didn’t finish" : "That photo didn’t work"}
          description={error}
          action={
            image ? (
              <Button size="sm" onClick={onScan}>Retry scan</Button>
            ) : (
              <Button size="sm" variant="secondary" onClick={onRetake}>Choose another photo</Button>
            )
          }
        />
      ) : null}
    </Card>
  );
}
