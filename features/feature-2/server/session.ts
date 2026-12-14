import { randomUUID } from "node:crypto";
import { getCampusProfile } from "@/shared/auth/profile";
import { clientEnv } from "@/shared/config/env";
import {
  getSupabaseAnonClient,
  getSupabaseServiceClient,
  isSupabaseServerConfigured,
} from "@/shared/supabase/server";
import type { Actor, SessionResult } from "@/features/feature-2/lib/types";

type ServiceClient = ReturnType<typeof getSupabaseServiceClient>;

interface ProfileRecord {
  id: string;
  campus_id: string;
  display_name: string;
  college_email: string;
}

async function getDemoCampus(db: ServiceClient): Promise<{
  id: string;
  name: string;
}> {
  const slug = clientEnv.defaultCampusSlug;
  const { data, error } = await db
    .from("campuses")
    .select("id,name")
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw new Error(`Campus lookup failed: ${error.message}`);
  if (!data) {
    throw new Error(
      `Campus "${slug}" is missing. Run \`npx supabase db reset\` to reseed local data.`,
    );
  }
  return data;
}

async function findAuthUserId(
  db: ServiceClient,
  email: string,
): Promise<string | null> {
  const { data, error } = await db.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  if (error) throw new Error(`Auth lookup failed: ${error.message}`);
  const match = data.users.find(
    (user) => user.email?.toLowerCase() === email.toLowerCase(),
  );
  return match?.id ?? null;
}

async function resolveProfile(
  db: ServiceClient,
  campus: { id: string; name: string },
  email: string,
  displayName: string,
): Promise<ProfileRecord> {
  const { data: existing, error: existingError } = await db
    .from("profiles")
    .select("id,campus_id,display_name,college_email")
    .eq("college_email", email)
    .eq("campus_id", campus.id)
    .maybeSingle();
  if (existingError) {
    throw new Error(`Profile lookup failed: ${existingError.message}`);
  }
  if (existing) return existing as ProfileRecord;

  let userId = await findAuthUserId(db, email);
  if (!userId) {
    const { data: created, error: createError } =
      await db.auth.admin.createUser({
        email,
        password: randomUUID(),
        email_confirm: true,
        user_metadata: { display_name: displayName },
      });
    if (createError || !created.user) {
      throw new Error(
        `Could not create the campus auth user: ${createError?.message ?? "unknown error"}`,
      );
    }
    userId = created.user.id;
  }

  const { data: anyProfile, error: anyProfileError } = await db
    .from("profiles")
    .select("id,campus_id,display_name,college_email")
    .eq("id", userId)
    .maybeSingle();
  if (anyProfileError) {
    throw new Error(`Profile lookup failed: ${anyProfileError.message}`);
  }
  if (anyProfile) {
    if (anyProfile.campus_id !== campus.id) {
      throw new Error(
        "This account belongs to another campus. Use an email for the selected campus.",
      );
    }
    return anyProfile as ProfileRecord;
  }

  const { data: inserted, error: insertError } = await db
    .from("profiles")
    .insert({
      id: userId,
      campus_id: campus.id,
      display_name: displayName,
      college_email: email,
      verified_at: new Date().toISOString(),
      role: "student",
    })
    .select("id,campus_id,display_name,college_email")
    .single();
  if (insertError || !inserted) {
    throw new Error(
      `Could not create the campus profile: ${insertError?.message ?? "unknown error"}`,
    );
  }
  return inserted as ProfileRecord;
}

/**
 * Resolve the signed Campus Pass cookie to the seeded/DB profile. Server-only:
 * the service client is used only to bridge the demo cookie to a profile row.
 */
export async function resolveActor(): Promise<Actor | null> {
  if (!isSupabaseServerConfigured()) return null;
  const cookie = await getCampusProfile();
  if (!cookie) return null;

  const db = getSupabaseServiceClient();
  const campus = await getDemoCampus(db);
  const email = cookie.email.trim().toLowerCase();
  const displayName =
    cookie.displayName.trim().slice(0, 80) || email.split("@")[0] || "Student";
  const profile = await resolveProfile(db, campus, email, displayName);

  return {
    profileId: profile.id,
    campusId: profile.campus_id,
    campusName: campus.name,
    displayName: profile.display_name,
    email: profile.college_email,
  };
}

/**
 * Mint a normal Supabase user session for the browser client. The demo cookie
 * stays the only sign-in; the minted session lets campus-scoped RLS protect
 * every browser read.
 */
export async function ensureActorSession(): Promise<SessionResult> {
  if (!isSupabaseServerConfigured()) {
    return {
      ok: false,
      reason: "no-supabase",
      message:
        "Supabase server env is missing. Add NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to .env.local.",
    };
  }
  const cookie = await getCampusProfile();
  if (!cookie) return { ok: false, reason: "no-campus-pass" };

  try {
    const actor = await resolveActor();
    if (!actor) return { ok: false, reason: "no-campus-pass" };

    const db = getSupabaseServiceClient();
    const { data: link, error: linkError } = await db.auth.admin.generateLink({
      type: "magiclink",
      email: actor.email,
    });
    const tokenHash = link?.properties?.hashed_token;
    if (linkError || !tokenHash) {
      return {
        ok: false,
        reason: "error",
        message: linkError?.message ?? "Could not mint a campus session.",
      };
    }

    const { data: verified, error: verifyError } =
      await getSupabaseAnonClient().auth.verifyOtp({
        type: "magiclink",
        token_hash: tokenHash,
      });
    const session = verified?.session;
    if (verifyError || !session) {
      return {
        ok: false,
        reason: "error",
        message:
          verifyError?.message ?? "Supabase did not return a campus session.",
      };
    }

    return {
      ok: true,
      actor,
      accessToken: session.access_token,
      refreshToken: session.refresh_token,
    };
  } catch (error) {
    return {
      ok: false,
      reason: "error",
      message:
        error instanceof Error ? error.message : "Session setup failed.",
    };
  }
}
