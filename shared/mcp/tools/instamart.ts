import { runMcpTool } from "@/shared/mcp/tools/call";
import {
  asArray,
  asBoolean,
  asNumber,
  asOptionalString,
  asRecord,
  asString,
  priceToPaise,
  unwrapData,
} from "@/shared/mcp/tools/parse";
import type {
  DeliveryStatus,
  InstamartCart,
  InstamartCartLine,
  InstamartProduct,
  InstamartVariant,
  PlacedOrder,
} from "@/shared/mcp/tools/types";

const INSTAMART = "instamart" as const;

function mapVariant(raw: unknown): InstamartVariant {
  const value = asRecord(raw);
  const price = asRecord(value.price);
  return {
    spinId: asString(value.spinId),
    skuId: asString(value.skuId),
    label:
      asOptionalString(value.displayName) ??
      asOptionalString(value.quantityDescription) ??
      "Pack",
    pricePaise: priceToPaise(price.offerPrice ?? price.mrp),
    mrpPaise: priceToPaise(price.mrp) || undefined,
    inStock: asBoolean(value.isInStockAndAvailable) ?? true,
    imageUrl: asOptionalString(value.imageUrl),
  };
}

function mapProduct(raw: unknown): InstamartProduct {
  const value = asRecord(raw);
  return {
    productId: asString(value.productId),
    name: asString(value.displayName, "Product"),
    brand: asString(value.brand),
    imageUrl: asOptionalString(
      asRecord(asArray(value.variations)[0]).imageUrl,
    ),
    variants: asArray(value.variations).map(mapVariant),
  };
}

export async function searchProducts(input: {
  query: string;
  addressId?: string;
  latitude?: number;
  longitude?: number;
}): Promise<InstamartProduct[]> {
  const location = input.addressId
    ? { addressId: input.addressId }
    : input.latitude !== undefined && input.longitude !== undefined
      ? { latitude: input.latitude, longitude: input.longitude }
      : {};
  return runMcpTool(
    INSTAMART,
    "search_products",
    { query: input.query, ...location },
    (raw) =>
      asArray(unwrapData(raw).products)
        .map(mapProduct)
        .filter((product) => product.productId !== ""),
    { retry: true },
  );
}

export interface InstamartCartInput {
  spinId: string;
  skuId: string;
  quantity: number;
}

export async function updateInstamartCart(input: {
  items: InstamartCartInput[];
  selectedAddressId?: string;
  latitude?: number;
  longitude?: number;
}): Promise<InstamartCart> {
  const location = input.selectedAddressId
    ? { selectedAddressId: input.selectedAddressId }
    : input.latitude !== undefined && input.longitude !== undefined
      ? { latitude: input.latitude, longitude: input.longitude }
      : {};
  return runMcpTool(
    INSTAMART,
    "update_cart",
    {
      ...location,
      items: input.items.map((item) => ({
        spinId: item.spinId,
        skuId: item.skuId,
        quantity: item.quantity,
      })),
    },
    mapInstamartCart,
  );
}

export async function getInstamartCart(): Promise<InstamartCart> {
  return runMcpTool(
    INSTAMART,
    "get_cart",
    {},
    mapInstamartCart,
    { retry: true },
  );
}

function mapInstamartCart(raw: unknown): InstamartCart {
  const data = unwrapData(raw);
  const items: InstamartCartLine[] = asArray(data.items).map((value) => {
    const item = asRecord(value);
    const qty = Math.max(1, Math.trunc(asNumber(item.quantity) ?? 1));
    const unitPricePaise = priceToPaise(item.discountedFinalPrice);
    return {
      spinId: asString(item.spinId),
      skuId: asString(item.skuId),
      name:
        asString(item.itemName, "Item") +
        (asOptionalString(item.itemVariant)
          ? ` · ${asString(item.itemVariant)}`
          : ""),
      qty,
      unitPricePaise,
      lineTotalPaise: unitPricePaise * qty,
      imageUrl: asOptionalString(item.imageUrl),
    };
  });

  const lineItems = asArray(asRecord(data.billBreakdown).lineItems);
  const deliveryLabel = lineItems.find((value) =>
    asString(asRecord(value).label).toLowerCase().includes("delivery"),
  );
  const itemTotalPaise =
    items.reduce((total, item) => total + item.lineTotalPaise, 0) ||
    priceToPaise(data.cartTotalAmount);
  const deliveryFeePaise = deliveryLabel
    ? priceToPaise(asRecord(deliveryLabel).value)
    : 0;
  const toPay = asRecord(asRecord(data.billBreakdown).toPay);
  const totalPaise =
    priceToPaise(toPay.value) || itemTotalPaise + deliveryFeePaise;

  return { items, itemTotalPaise, deliveryFeePaise, totalPaise };
}

export async function checkoutInstamart(input: {
  addressId: string;
  paymentMethod?: string;
}): Promise<PlacedOrder> {
  return runMcpTool(
    INSTAMART,
    "checkout",
    {
      addressId: input.addressId,
      ...(input.paymentMethod
        ? { paymentMethod: input.paymentMethod }
        : {}),
    },
    (raw) => {
      const data = unwrapData(raw);
      return {
        orderId: asString(data.orderId, "unknown"),
        status: asString(data.status, "UNKNOWN"),
        totalPaise: priceToPaise(data.cartTotal) || undefined,
        etaText: asOptionalString(data.deliveryLabel),
        deliveryAddress: asOptionalString(data.deliveryAddress),
      };
    },
  );
}

export async function trackInstamartOrder(input: {
  orderId: string;
  lat: number;
  lng: number;
}): Promise<DeliveryStatus> {
  return runMcpTool(
    INSTAMART,
    "track_order",
    { orderId: input.orderId, lat: input.lat, lng: input.lng },
    (raw) => {
      const data = unwrapData(raw);
      const deliveryBy = asNumber(data.deliveryBy);
      return {
        orderId: asString(data.orderId, input.orderId),
        statusText: asOptionalString(data.status),
        etaText: asOptionalString(data.etaText),
        delivered: asBoolean(data.delivered) ?? false,
        cancelled: asBoolean(data.cancelled) ?? false,
        pollIntervalSec: asNumber(data.pollIntervalSec),
        deliveryBy: deliveryBy
          ? new Date(deliveryBy).toISOString()
          : undefined,
      };
    },
    { retry: true },
  );
}
