/**
 * Server-only Campus Pass cookie helpers. The cookie is signed so the browser
 * cannot edit the profile, but this remains a demo gate with no real auth.
 */

import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getAuthConfig } from "@/shared/config/env";

export const CAMPUS_PASS_COOKIE = "campus_pass";

export interface CampusProfile {
  email: string;
  displayName: string;
  collegeName?: string;
  verifiedAt: string;
}

function sign(value: string, secret: string): string {
  return createHmac("sha256", secret).update(value).digest("base64url");
}

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function encodeCampusProfile(
  profile: CampusProfile,
  secret: string,
): string {
  const payload = Buffer.from(JSON.stringify(profile)).toString("base64url");
  return `${payload}.${sign(payload, secret)}`;
}

export function decodeCampusProfile(
  value: string | undefined,
  secret: string,
): CampusProfile | null {
  if (!value) return null;
  const [payload, signature] = value.split(".");
  if (!payload || !signature || !safeEqual(sign(payload, secret), signature)) {
    return null;
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as Partial<CampusProfile>;
    if (
      typeof parsed.email !== "string" ||
      typeof parsed.displayName !== "string" ||
      typeof parsed.verifiedAt !== "string"
    ) {
      return null;
    }
    return parsed as CampusProfile;
  } catch {
    return null;
  }
}

export async function getCampusProfile(): Promise<CampusProfile | null> {
  const store = await cookies();
  return decodeCampusProfile(
    store.get(CAMPUS_PASS_COOKIE)?.value,
    getAuthConfig().cookieSecret,
  );
}

export async function setCampusProfile(profile: CampusProfile): Promise<void> {
  const store = await cookies();
  store.set(
    CAMPUS_PASS_COOKIE,
    encodeCampusProfile(profile, getAuthConfig().cookieSecret),
    {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    },
  );
}

export async function clearCampusProfile(): Promise<void> {
  const store = await cookies();
  store.delete(CAMPUS_PASS_COOKIE);
}

export async function requireCampusProfile(): Promise<CampusProfile> {
  const profile = await getCampusProfile();
  if (!profile) redirect("/?campus=required");
  return profile;
}
