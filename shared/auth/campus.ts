/**
 * Campus Pass input rules. Pure functions only: the fixed demo OTP is passed
 * in by the server caller so this module stays safe to import from the client.
 *
 * This is a product-level demo gate, NOT Swiggy Student Rewards verification.
 */

export interface CampusPassInput {
  email: string;
  otp: string;
  displayName?: string;
  collegeName?: string;
}

export interface CampusPassResult {
  ok: boolean;
  error?: string;
  profile?: {
    email: string;
    displayName: string;
    collegeName?: string;
    verifiedAt: string;
  };
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function matchesEmailDomain(email: string, domains: string[]): boolean {
  const normalizedEmail = normalizeEmail(email);
  const at = normalizedEmail.lastIndexOf("@");
  if (at < 1 || at === normalizedEmail.length - 1) return false;
  const host = normalizedEmail.slice(at + 1);

  return domains.some((rawDomain) => {
    const domain = rawDomain.trim().toLowerCase();
    if (!domain) return false;
    if (domain.startsWith(".")) return host.endsWith(domain);
    return host === domain || host.endsWith(`.${domain}`);
  });
}

export function deriveDisplayName(email: string): string {
  const local = normalizeEmail(email).split("@")[0] ?? "Student";
  return local
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function validateCampusPass(
  input: CampusPassInput,
  config: { expectedOtp: string; domains: string[]; now?: Date },
): CampusPassResult {
  const email = normalizeEmail(input.email);
  if (!email || !email.includes("@")) {
    return { ok: false, error: "Enter your college email address." };
  }
  if (!matchesEmailDomain(email, config.domains)) {
    return {
      ok: false,
      error: `Use a campus email ending in ${config.domains.join(" or ")} (e.g. you@campus.edu).`,
    };
  }
  if (input.otp.trim() !== config.expectedOtp) {
    return { ok: false, error: "That access code does not match." };
  }

  const collegeName = input.collegeName?.trim() || undefined;

  return {
    ok: true,
    profile: {
      email,
      displayName: input.displayName?.trim() || deriveDisplayName(email),
      ...(collegeName ? { collegeName } : {}),
      verifiedAt: (config.now ?? new Date()).toISOString(),
    },
  };
}
