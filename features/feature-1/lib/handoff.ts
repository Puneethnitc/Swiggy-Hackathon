import { assertPaise } from "@/shared/lib/money";
import type { EscapeDeal } from "@/features/feature-1/lib/schema";

export function buildGroupOrderUrl(
  deal: Pick<
    EscapeDeal,
    "id" | "name" | "restaurantId" | "restaurantName" | "pricePaise"
  >,
): string {
  const values = {
    storeId: deal.restaurantId.trim(),
    storeName: deal.restaurantName.trim(),
    itemId: deal.id.trim(),
    itemName: deal.name.trim(),
  };
  if (Object.values(values).some((value) => !value)) {
    throw new Error("A restaurant and dish are required for group ordering.");
  }
  assertPaise(deal.pricePaise, "deal price");

  const params = new URLSearchParams({
    ...values,
    price: String(deal.pricePaise),
  });
  return `/group-orders/new?${params.toString()}`;
}
