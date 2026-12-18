"use client";

import { useState } from "react";
import { createAddressAction } from "@/features/feature-2/server/actions";
import { Button } from "@/shared/ui/primitives/button";
import { Card } from "@/shared/ui/primitives/card";

const CATEGORIES = [
  "HOME",
  "WORK",
  "OFFICE",
  "FRIENDS_AND_FAMILY",
  "OTHER",
] as const;

/**
 * Shown when the connected Swiggy account has no saved address yet
 * (get_addresses returns total 0 / "no_saved_address"). Creates a real saved
 * address through the Swiggy MCP create_address tool — the account holder
 * name and phone are required by Swiggy, the address is parsed into
 * addressLine/city/postalCode by the server action.
 */
export function AddressForm({
  defaultName,
  onCreated,
}: {
  defaultName: string;
  onCreated: () => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError(null);
    const result = await createAddressAction({
      fullAddress: String(form.get("fullAddress") ?? ""),
      city: String(form.get("city") ?? ""),
      postalCode: String(form.get("postalCode") ?? ""),
      addressCategory: String(form.get("addressCategory") ?? "HOME"),
      addressTag: String(form.get("addressTag") ?? "") || undefined,
      userName: String(form.get("userName") ?? ""),
      userPhone: String(form.get("userPhone") ?? ""),
    });
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onCreated();
  }

  return (
    <Card tone="primary" className="border-primary/30 space-y-4">
      <div>
        <h3 className="text-sm font-semibold">
          Add your delivery address on Swiggy
        </h3>
        <p className="mt-1 text-sm text-muted">
          Your Swiggy account has no saved address yet. Add one — it is saved
          to your Swiggy account and used for live restaurants, the group cart,
          and checkout.
        </p>
      </div>

      <form className="grid gap-3 sm:grid-cols-2" onSubmit={handleSubmit}>
        <label className="block text-sm sm:col-span-2">
          <span className="mb-1 block font-medium">Full address</span>
          <textarea
            name="fullAddress"
            rows={2}
            required
            minLength={10}
            maxLength={300}
            placeholder="Hostel Block A, Room 214, Institute of Technology"
            className="w-full rounded-xl border border-border bg-surface-raised px-3 py-2 text-sm"
          />
        </label>

        <label className="block text-sm">
          <span className="mb-1 block font-medium">City</span>
          <input
            name="city"
            required
            minLength={2}
            maxLength={80}
            defaultValue="Bengaluru"
            className="min-h-11 w-full rounded-xl border border-border bg-surface-raised px-3 text-sm outline-none focus:border-primary"
          />
        </label>

        <label className="block text-sm">
          <span className="mb-1 block font-medium">PIN code</span>
          <input
            name="postalCode"
            required
            inputMode="numeric"
            pattern="[1-9][0-9]{5}"
            maxLength={6}
            placeholder="560001"
            className="min-h-11 w-full rounded-xl border border-border bg-surface-raised px-3 text-sm outline-none focus:border-primary"
          />
        </label>

        <label className="block text-sm">
          <span className="mb-1 block font-medium">Address type</span>
          <select
            name="addressCategory"
            defaultValue="HOME"
            className="min-h-11 w-full rounded-xl border border-border bg-surface-raised px-3 text-sm outline-none focus:border-primary"
          >
            {CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category.replace(/_/g, " ")}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-sm">
          <span className="mb-1 block font-medium">
            Label <span className="text-muted">(optional)</span>
          </span>
          <input
            name="addressTag"
            maxLength={40}
            defaultValue="Campus"
            className="min-h-11 w-full rounded-xl border border-border bg-surface-raised px-3 text-sm outline-none focus:border-primary"
          />
        </label>

        <label className="block text-sm">
          <span className="mb-1 block font-medium">Your name</span>
          <input
            name="userName"
            required
            minLength={2}
            maxLength={80}
            defaultValue={defaultName}
            className="min-h-11 w-full rounded-xl border border-border bg-surface-raised px-3 text-sm outline-none focus:border-primary"
          />
        </label>

        <label className="block text-sm">
          <span className="mb-1 block font-medium">Phone (Swiggy account)</span>
          <input
            name="userPhone"
            required
            inputMode="numeric"
            pattern="[6-9][0-9]{9}"
            maxLength={10}
            placeholder="10-digit mobile number"
            className="min-h-11 w-full rounded-xl border border-border bg-surface-raised px-3 text-sm outline-none focus:border-primary"
          />
        </label>

        {error ? (
          <p role="alert" className="text-sm font-medium text-danger sm:col-span-2">
            {error}
          </p>
        ) : null}

        <div className="sm:col-span-2">
          <Button type="submit" disabled={pending}>
            {pending ? "Saving to Swiggy…" : "Save address on Swiggy"}
          </Button>
        </div>
      </form>
    </Card>
  );
}