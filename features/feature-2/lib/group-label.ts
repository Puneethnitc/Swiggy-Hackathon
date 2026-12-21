/**
 * Optional group name is stored inline in `delivery_location` as
 * "<Group Name> · <Delivery Location>" so no schema migration is required.
 */
export function formatDeliveryWithGroupName(
  groupName: string,
  deliveryLocation: string,
): string {
  const cleanGroup = groupName.trim().slice(0, 60);
  const cleanLocation = deliveryLocation.trim();
  if (!cleanGroup) return cleanLocation.slice(0, 200);
  const combined = `${cleanGroup} · ${cleanLocation}`;
  return combined.slice(0, 200);
}

export function splitGroupLabel(
  deliveryLocation: string,
  fallbackStoreName: string,
): { groupName: string | null; location: string } {
  const idx = deliveryLocation.indexOf(" · ");
  if (idx > 0 && idx < 64) {
    return {
      groupName: deliveryLocation.slice(0, idx).trim() || null,
      location: deliveryLocation.slice(idx + 3).trim() || deliveryLocation,
    };
  }
  return {
    groupName: null,
    location: deliveryLocation || fallbackStoreName,
  };
}
