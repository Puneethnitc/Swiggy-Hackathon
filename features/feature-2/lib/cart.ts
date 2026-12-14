import { splitBill, sumPaise } from "@/shared/lib/money";
import type { ItemRow, MemberRow } from "@/features/feature-2/lib/types";

export interface MemberShare {
  userId: string;
  subtotalPaise: number;
  sharePaise: number;
  isHost: boolean;
}

export interface OrderSplit {
  members: MemberShare[];
  subtotalPaise: number;
  deliveryFeePaise: number;
  totalPaise: number;
  feeSharePaise: number;
  remainderPaise: number;
}

export function memberSubtotalPaise(
  items: ItemRow[],
  userId: string,
): number {
  return sumPaise(
    items
      .filter((item) => item.user_id === userId)
      .map((item) => item.unit_price_paise * item.qty),
  );
}

export function sortMembers(members: MemberRow[]): MemberRow[] {
  return [...members].sort((a, b) => {
    if (a.joined_at === b.joined_at) return a.user_id.localeCompare(b.user_id);
    return a.joined_at.localeCompare(b.joined_at);
  });
}

/**
 * Subtotal per member plus an equal delivery split. The shared splitBill
 * function floors the fee share and puts the rounding remainder on the host,
 * with the invariant sum(shares) === sum(subtotals) + delivery fee.
 */
export function buildOrderSplit(input: {
  members: MemberRow[];
  items: ItemRow[];
  hostId: string;
  deliveryFeePaise: number;
}): OrderSplit {
  const members = sortMembers(input.members);
  if (members.length === 0) {
    throw new RangeError("An order needs at least one member");
  }
  const hostIndex = Math.max(
    0,
    members.findIndex((member) => member.user_id === input.hostId),
  );
  const subtotals = members.map((member) =>
    memberSubtotalPaise(input.items, member.user_id),
  );
  const split = splitBill(subtotals, input.deliveryFeePaise, hostIndex);

  return {
    members: members.map((member, index) => ({
      userId: member.user_id,
      subtotalPaise: subtotals[index],
      sharePaise: split.sharesPaise[index],
      isHost: index === hostIndex,
    })),
    subtotalPaise: split.subtotalPaise,
    deliveryFeePaise: split.deliveryFeePaise,
    totalPaise: split.totalPaise,
    feeSharePaise: split.perMemberFeePaise,
    remainderPaise: split.remainderPaise,
  };
}

export function groupItemsByMember(
  items: ItemRow[],
): Map<string, ItemRow[]> {
  const grouped = new Map<string, ItemRow[]>();
  for (const item of items) {
    grouped.set(item.user_id, [...(grouped.get(item.user_id) ?? []), item]);
  }
  return grouped;
}
