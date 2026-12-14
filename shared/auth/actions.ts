"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { validateCampusPass } from "@/shared/auth/campus";
import { clearCampusProfile, setCampusProfile } from "@/shared/auth/profile";
import { getAuthConfig } from "@/shared/config/env";

export interface CampusPassState {
  status: "idle" | "error" | "success";
  message?: string;
}

const inputSchema = z.object({
  email: z.string().min(3).max(160),
  otp: z.string().min(1).max(12),
  displayName: z.string().max(80).optional(),
});

export async function signInWithCampusPass(
  _previous: CampusPassState,
  formData: FormData,
): Promise<CampusPassState> {
  const parsed = inputSchema.safeParse({
    email: formData.get("email"),
    otp: formData.get("otp"),
    displayName: formData.get("displayName") || undefined,
  });

  if (!parsed.success) {
    return { status: "error", message: "Fill in your college email and access code." };
  }

  const config = getAuthConfig();
  const result = validateCampusPass(parsed.data, {
    expectedOtp: config.demoOtp,
    domains: config.domains,
  });

  if (!result.ok || !result.profile) {
    return { status: "error", message: result.error ?? "Campus pass failed." };
  }

  await setCampusProfile(result.profile);
  revalidatePath("/");
  return {
    status: "success",
    message: `Signed in as ${result.profile.displayName}.`,
  };
}

export async function signOutCampusPass(): Promise<void> {
  await clearCampusProfile();
  revalidatePath("/");
}
