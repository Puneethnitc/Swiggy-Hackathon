import { randomUUID } from "node:crypto";
import { getCampusProfile } from "@/shared/auth/profile";
import { clientEnv } from "@/shared/config/env";
import {
  getSupabaseServiceClient,
  isSupabaseServerConfigured,
} from "@/shared/supabase/server";
import type { Actor } from "@/features/feature-3/lib/types";

type ServiceClient = ReturnType<typeof getSupabaseServiceClient>;

interface ProfileRecord {
  id: string;
  campus_id: string;
  display_name: string;
  college_email: string;
}

interface CampusRecord {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

async function getCampus(db: ServiceClient): Promise<CampusRecord> {
  const slug = clientEnv.defaultCampusSlug;
  const { data, error } = await db
    .from("campuses")
    .select("id,name,lat,lng")
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw new Error(`Campus lookup failed: ${error.message}`);
  if (!data) {
    throw new Error(
      `Campus "${slug}" is missing. Run \`npx supabase db reset\` to reseed local data.`,
    );
  }
  return data as CampusRecord;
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
  campus: CampusRecord,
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
      const { data: updated, error: updateError } = await db
        .from("profiles")
        .update({ campus_id: campus.id })
        .eq("id", anyProfile.id)
        .select("id,campus_id,display_name,college_email")
        .single();
      if (updateError || !updated) {
        throw new Error(
          `Could not update campus for profile: ${updateError?.message ?? "unknown error"}`,
        );
      }
      return updated as ProfileRecord;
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
 * Feature-local Campus Pass -> Supabase profile resolver (same pattern as
 * Feature 2, implemented locally without cross-feature imports).
 */
export async function resolveActor(): Promise<Actor | null> {
  if (!isSupabaseServerConfigured()) return null;
  const cookie = await getCampusProfile();
  if (!cookie) return null;

  const db = getSupabaseServiceClient();
  const campus = await getCampus(db);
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
    campusLat: Number(campus.lat),
    campusLng: Number(campus.lng),
  };
}

