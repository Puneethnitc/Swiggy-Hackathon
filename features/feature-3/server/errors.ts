import type { ErrorCode } from "@/features/feature-3/lib/types";

export class Feature3Error extends Error {
  readonly code: ErrorCode;

  constructor(code: ErrorCode, message: string) {
    super(message);
    this.name = "Feature3Error";
    this.code = code;
  }
}
