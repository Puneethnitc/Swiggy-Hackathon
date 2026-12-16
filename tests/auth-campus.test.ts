import { describe, expect, it } from "vitest";
import {
  deriveDisplayName,
  matchesEmailDomain,
  validateCampusPass,
} from "@/shared/auth/campus";
import { decodeCampusProfile, encodeCampusProfile } from "@/shared/auth/profile";

describe("Campus Pass rules", () => {
  it("accepts .edu and .ac.in domains only", () => {
    const domains = [".edu", ".ac.in"];
    expect(matchesEmailDomain("student@demo.edu", domains)).toBe(true);
    expect(matchesEmailDomain("student@iitb.ac.in", domains)).toBe(true);
    expect(matchesEmailDomain("random@gmail.com", domains)).toBe(false);
    expect(matchesEmailDomain("not-an-email", domains)).toBe(false);
  });

  it("checks the fixed demo OTP and derives a display name", () => {
    const result = validateCampusPass(
      { email: "asha.sharma@demo.edu", otp: "000000" },
      { expectedOtp: "000000", domains: [".edu"] },
    );
    expect(result.ok).toBe(true);
    expect(result.profile?.displayName).toBe("Asha Sharma");
    expect(deriveDisplayName("rohan_rao@demo.edu")).toBe("Rohan Rao");
    expect(
      validateCampusPass(
        { email: "student@demo.edu", otp: "123456" },
        { expectedOtp: "000000", domains: [".edu"] },
      ).ok,
    ).toBe(false);
  });

  it("rejects non-campus email", () => {
    const result = validateCampusPass(
      { email: "student@gmail.com", otp: "000000" },
      { expectedOtp: "000000", domains: [".edu"] },
    );
    expect(result.ok).toBe(false);
    expect(result.error).toContain("@");
  });
});

describe("Campus Pass cookie payload", () => {
  it("round-trips a signed profile", () => {
    const profile = {
      email: "student@demo.edu",
      displayName: "Test Student",
      verifiedAt: "2026-12-14T12:00:00.000Z",
    };
    const token = encodeCampusProfile(profile, "test-secret");
    expect(decodeCampusProfile(token, "test-secret")).toEqual(profile);
  });

  it("rejects tampering", () => {
    const token = encodeCampusProfile(
      {
        email: "student@demo.edu",
        displayName: "Test Student",
        verifiedAt: "2026-12-14T12:00:00.000Z",
      },
      "test-secret",
    );
    expect(decodeCampusProfile(`${token}x`, "test-secret")).toBeNull();
    expect(decodeCampusProfile(token, "other-secret")).toBeNull();
  });
});