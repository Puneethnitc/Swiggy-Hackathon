"use client";

import { useCallback, useState, useTransition } from "react";
import { analyzeMenu } from "@/features/feature-1/server/analyze-menu";
import { Button } from "@/shared/ui/primitives/button";
import type { AnalyzeResult } from "@/features/feature-1/lib/types";

const MAX_DIM = 1600;
const MAX_BYTES = 1.5 * 1024 * 1024;

function compress(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const canvas = document.createElement("canvas");
      let { width, height } = img;
      const scale = Math.min(1, MAX_DIM / width, MAX_DIM / height);
      width = Math.round(width * scale);
      height = Math.round(height * scale);
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("Canvas not supported"));
      ctx.drawImage(img, 0, 0, width, height);

      let quality = 0.85;
      let dataUrl = canvas.toDataURL("image/jpeg", quality);
      // Reduce quality until under the byte cap (rough proxy via data URL length).
      while (dataUrl.length * 0.75 > MAX_BYTES && quality > 0.4) {
        quality -= 0.1;
        dataUrl = canvas.toDataURL("image/jpeg", quality);
      }
      resolve(dataUrl);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Failed to load image"));
    };
    img.src = url;
  });
}

interface UploadViewProps {
  onDone: (result: AnalyzeResult) => void;
}

export function UploadView({ onDone }: UploadViewProps) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [isScanning, startScan] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const handleFiles = useCallback(
    (selected: FileList | null) => {
      if (!selected?.length) return;
      const f = selected[0];
      if (!f.type.startsWith("image/")) {
        setError("Please upload an image file.");
        return;
      }
      setFile(f);
      setError(null);
      setPreview(URL.createObjectURL(f));
    },
    [],
  );

  const handleScan = useCallback(async () => {
    if (!file || !preview) return;
    setError(null);
    startScan(async () => {
      try {
        const compressed = await compress(file);
        const result = await analyzeMenu({ imageDataUrl: compressed });
        onDone(result);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Menu scan failed. Try again.",
        );
      }
    });
  }, [file, preview, onDone, startScan]);

  return (
    <div className="space-y-5 max-w-2xl">
      <div className="flex flex-col items-center gap-3">
        <div className="relative inline-block">
          {preview ? (
            <img
              src={preview}
              alt="Menu preview"
              className="rounded-[16px] border border-border w-64 h-64 object-cover shadow-card"
            />
          ) : (
            <div className="rounded-[16px] border-2 border-dashed border-border w-64 h-64 flex items-center justify-center text-muted">
              📷
            </div>
          )}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => handleFiles(e.target.files)}
          />
          <Button variant="ghost" size="sm" onClick={() => {
            const input = document.querySelector('input[type="file"]') as HTMLInputElement | null;
            input?.click();
          }}>
            {file ? "Change photo" : "Choose photo"}
          </Button>
        </div>
        <p className="text-xs text-muted">
          Photo is compressed to ≤1.5MB before upload.
        </p>
      </div>

      <div className="flex items-center gap-3">
        <Button
          variant="primary"
          size="lg"
          disabled={!preview || isScanning}
          onClick={handleScan}
        >
          {isScanning ? "Reading menu…" : "Scan mess menu"}
        </Button>
        {error && (
          <span className="text-xs text-danger">{error}</span>
        )}
      </div>
    </div>
  );
}
