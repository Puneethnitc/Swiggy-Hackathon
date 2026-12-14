import { McpError } from "@/shared/mcp/errors";
import type { McpServer } from "@/shared/mcp/client";
import {
  MOCK_ADDRESS,
  MOCK_DINEOUT_RESTAURANTS,
  MOCK_DISHES,
  MOCK_EVENTS,
  MOCK_INSTAMART_PRODUCTS,
  MOCK_RESTAURANTS,
  type MockDish,
} from "@/shared/mcp/mock/fixtures";

/**
 * Deterministic mock transport. Inputs and outputs follow the documented
 * Swiggy MCP payload shapes so the typed wrappers map mocks and live calls
 * through the same code path.
 */

const MOCK_NOW = Date.parse("2026-12-14T12:00:00.000Z");

interface CartLine {
  menu_item_id: string;
  quantity: number;
}

interface MockFoodCart {
  restaurantId: string;
  restaurantName: string;
  addressId: string;
  lines: CartLine[];
}

interface MockInstamartLine {
  spinId: string;
  skuId: string;
  quantity: number;
}

let foodCart: MockFoodCart | null = null;
let instamartCart: MockInstamartLine[] = [];

export function resetMockState(): void {
  foodCart = null;
  instamartCart = [];
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asNumber(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

function findDish(id: string): MockDish | undefined {
  return MOCK_DISHES.find((dish) => dish.menu_item_id === id);
}

function restaurantById(id: string) {
  return MOCK_RESTAURANTS.find((restaurant) => restaurant.id === id);
}

function dishSearchRank(dish: MockDish, query: string): number {
  const needle = query.trim().toLowerCase();
  if (!needle) return 0;
  const haystack =
    `${dish.name} ${dish.description} ${dish.category} ${dish.restaurant_name}`.toLowerCase();
  return haystack.includes(needle) ? 0 : 1;
}

function searchMenu(args: Record<string, unknown>) {
  const query = asString(args.query);
  const items = [...MOCK_DISHES]
    .sort((a, b) => dishSearchRank(a, query) - dishSearchRank(b, query))
    .map((dish) => ({
      name: dish.name,
      price: dish.price,
      isVeg: dish.isVeg,
      menu_item_id: dish.menu_item_id,
      inStock: dish.inStock,
      restaurant_id: dish.restaurant_id,
      restaurant_name: dish.restaurant_name,
      imageUrl: dish.imageUrl,
      rating: dish.restaurant_rating,
      totalRatings: "1.2K",
      hasVariants: false,
      hasAddons: false,
      isBestseller: dish.isBestseller,
    }));
  return {
    items,
    query,
    totalItems: items.length,
    hasMore: false,
  };
}

function searchRestaurants(args: Record<string, unknown>) {
  const query = asString(args.query);
  const dishes = [...MOCK_DISHES]
    .sort((a, b) => dishSearchRank(a, query) - dishSearchRank(b, query))
    .map((dish) => ({
      id: dish.menu_item_id,
      name: dish.name,
      price: dish.price,
      isVeg: dish.isVeg,
      description: dish.description,
      imageUrl: dish.imageUrl,
      category: dish.category,
      inStock: true,
      restaurantId: dish.restaurant_id,
      restaurantName: dish.restaurant_name,
      restaurantRating: dish.restaurant_rating,
      restaurantAreaName: restaurantById(dish.restaurant_id)?.areaName,
      deliveryTimeMinutes: dish.deliveryTimeMinutes,
    }));
  return {
    restaurants: MOCK_RESTAURANTS,
    dishes,
    nextOffset: undefined,
    query,
    totalRestaurants: MOCK_RESTAURANTS.length,
    hasMore: false,
  };
}

function getRestaurantMenu(args: Record<string, unknown>) {
  const restaurantId = asString(args.restaurantId);
  const restaurant = restaurantById(restaurantId) ?? MOCK_RESTAURANTS[0];
  const dishes = MOCK_DISHES.filter(
    (dish) => dish.restaurant_id === restaurant.id,
  );
  const grouped = new Map<string, MockDish[]>();
  for (const dish of dishes) {
    grouped.set(dish.category, [...(grouped.get(dish.category) ?? []), dish]);
  }
  return {
    restaurant: {
      id: restaurant.id,
      name: restaurant.name,
      areaName: restaurant.areaName,
      cuisines: restaurant.cuisines,
      avgRating: restaurant.avgRating,
      costForTwoMessage: restaurant.costForTwo,
      isOpen: true,
      deliveryTime: restaurant.deliveryTimeMinutes,
      slaString: restaurant.deliveryTimeRange,
      address: `${restaurant.areaName}, Demo Institute of Technology`,
      imageUrl: restaurant.imageUrl,
    },
    categories: Array.from(grouped.entries()).map(([title, items]) => ({
      title,
      categoryId: title.toLowerCase().replace(/\s+/g, "_"),
      totalItems: items.length,
      hasMoreItems: false,
      items: items.map((dish) => ({
        id: dish.menu_item_id,
        name: dish.name,
        description: dish.description,
        price: dish.price,
        inStock: dish.inStock,
        isVeg: dish.isVeg,
        isBestseller: dish.isBestseller,
        rating: String(dish.restaurant_rating),
        imageUrl: dish.imageUrl,
        hasVariants: false,
        hasAddons: false,
      })),
    })),
    totalCategories: grouped.size,
    page: 1,
    pageSize: 8,
    hasMore: false,
  };
}

function getAddresses() {
  return {
    addresses: [MOCK_ADDRESS],
    pagination: {
      page: 1,
      pageSize: 10,
      total: 1,
      totalPages: 1,
      hasMore: false,
    },
    resolution: {
      defaultAddressId: MOCK_ADDRESS.id,
      resolutionSource: "user_selected_address" as const,
      needsUserClarification: false,
      candidateAddressIds: [MOCK_ADDRESS.id],
    },
  };
}

function buildFoodCartPayload() {
  if (!foodCart || foodCart.lines.length === 0) {
    return {
      data: {
        cart_id: "mock_food_cart",
        restaurant: null,
        items: [],
        item_count: 0,
        pricing: {
          item_total: 0,
          delivery_charge: 0,
          taxes_and_charges: 0,
          to_pay: 0,
        },
      },
      addressId: MOCK_ADDRESS.id,
      availablePaymentMethods: ["Cash", "UPI"],
    };
  }

  const items = foodCart.lines.flatMap((line) => {
    const dish = findDish(line.menu_item_id);
    if (!dish) return [];
    const subtotal = dish.price * line.quantity;
    return [
      {
        menu_item_id: dish.menu_item_id,
        name: dish.name,
        imageUrl: dish.imageUrl,
        quantity: line.quantity,
        is_veg: dish.isVeg,
        subtotal,
        total: subtotal,
        final_price: subtotal,
        in_stock: true,
      },
    ];
  });
  const itemTotal = items.reduce((total, item) => total + item.total, 0);
  const deliveryCharge = itemTotal > 0 ? 25 : 0;
  return {
    data: {
      cart_id: "mock_food_cart",
      restaurant: {
        id: foodCart.restaurantId,
        name: foodCart.restaurantName,
      },
      items,
      item_count: items.reduce((count, item) => count + item.quantity, 0),
      pricing: {
        item_total: itemTotal,
        delivery_charge: deliveryCharge,
        taxes_and_charges: 0,
        to_pay: itemTotal + deliveryCharge,
      },
    },
    addressId: foodCart.addressId,
    availablePaymentMethods: ["Cash", "UPI"],
  };
}

function updateFoodCart(args: Record<string, unknown>) {
  const restaurantId = asString(args.restaurantId);
  const restaurant = restaurantById(restaurantId);
  if (!restaurant) {
    throw new McpError("TOOL_ERROR", "Unknown mock restaurant.");
  }
  const requested = Array.isArray(args.cartItems) ? args.cartItems : [];
  const lines = requested.map((value) => {
    const item = asRecord(value);
    return {
      menu_item_id: asString(item.menu_item_id),
      quantity: Math.max(1, Math.trunc(asNumber(item.quantity, 1))),
    };
  });
  for (const line of lines) {
    if (!findDish(line.menu_item_id)) {
      throw new McpError("TOOL_ERROR", "Unknown mock menu item.");
    }
  }
  foodCart = {
    restaurantId,
    restaurantName: restaurant.name,
    addressId: asString(args.addressId, MOCK_ADDRESS.id),
    lines,
  };
  return buildFoodCartPayload();
}

function placeFoodOrder() {
  const cart = buildFoodCartPayload();
  const items = cart.data.items as Array<{
    name: string;
    quantity: number;
    total: number;
  }>;
  if (items.length === 0) {
    throw new McpError("TOOL_ERROR", "Cannot place an empty mock cart.");
  }
  return {
    orderId: "mock_food_order_1001",
    status: "CONFIRMED",
    normalizedStatus: "success",
    items,
    restaurantName: cart.data.restaurant?.name ?? "Campus Kitchen",
    restaurantAddress: "Hostel Circle",
    totalAmount: cart.data.pricing.to_pay,
    estimatedDelivery: "18 mins",
    deliveryAddress: MOCK_ADDRESS.addressLine,
  };
}

function getFoodDeliveryStatus(args: Record<string, unknown>) {
  const orderId = asString(args.orderId, "mock_food_order_1001");
  return {
    orderId,
    deliveryBy: MOCK_NOW + 12 * 60 * 1000,
    serverNow: MOCK_NOW,
    etaText: "12 mins",
    cancelled: false,
    delivered: false,
    disabled: false,
    statusText: "Out for delivery",
    pollIntervalSec: 30,
  };
}

function searchProducts(args: Record<string, unknown>) {
  const query = asString(args.query).trim().toLowerCase();
  const products = [...MOCK_INSTAMART_PRODUCTS].sort((a, b) => {
    if (!query) return 0;
    const aHit = `${a.displayName} ${a.brand}`.toLowerCase().includes(query);
    const bHit = `${b.displayName} ${b.brand}`.toLowerCase().includes(query);
    return Number(bHit) - Number(aHit);
  });
  return { nextOffset: "0", products };
}

function instamartVariant(spinId: string, skuId: string) {
  for (const product of MOCK_INSTAMART_PRODUCTS) {
    for (const variant of product.variations) {
      if (variant.spinId === spinId || variant.skuId === skuId) {
        return { product, variant };
      }
    }
  }
  return null;
}

function buildInstamartCartPayload() {
  const items = instamartCart.flatMap((line) => {
    const match = instamartVariant(line.spinId, line.skuId);
    if (!match) return [];
    const unitPrice = match.variant.price.offerPrice;
    return [
      {
        spinId: match.variant.spinId,
        skuId: match.variant.skuId,
        productId: match.product.productId,
        storeId: "store_campus_instamart",
        itemName: match.variant.displayName,
        itemVariant: match.variant.quantityDescription,
        quantity: line.quantity,
        isInStockAndAvailable: match.variant.isInStockAndAvailable,
        mrp: match.variant.price.mrp,
        discountedFinalPrice: unitPrice,
        imageUrl: match.variant.imageUrl,
      },
    ];
  });
  const total = items.reduce(
    (sum, item) => sum + item.discountedFinalPrice * item.quantity,
    0,
  );
  const delivery = total > 0 ? 19 : 0;
  return {
    selectedAddress: MOCK_ADDRESS.id,
    selectedAddressDetails: {
      id: MOCK_ADDRESS.id,
      address: MOCK_ADDRESS.addressLine,
      area: "Hostel Circle",
      name: "Campus Hostel A",
      mobile: "0000000000",
      category: "Hostel",
      city: "Bengaluru",
    },
    cartTotalAmount: String(total),
    items,
    billBreakdown: {
      lineItems: [
        { label: "Item total", value: `₹${total}` },
        { label: "Delivery", value: `₹${delivery}` },
      ],
      toPay: { label: "To pay", value: `₹${total + delivery}` },
    },
    cartId: "mock_instamart_cart",
    availablePaymentMethods: ["Cash", "UPI"],
    paymentOptions: null,
  };
}

function updateInstamartCart(args: Record<string, unknown>) {
  const requested = Array.isArray(args.items) ? args.items : [];
  instamartCart = requested.map((value) => {
    const item = asRecord(value);
    return {
      spinId: asString(item.spinId),
      skuId: asString(item.skuId),
      quantity: Math.max(1, Math.trunc(asNumber(item.quantity, 1))),
    };
  });
  for (const line of instamartCart) {
    if (!instamartVariant(line.spinId, line.skuId)) {
      throw new McpError("TOOL_ERROR", "Unknown mock Instamart variant.");
    }
  }
  return buildInstamartCartPayload();
}

function checkoutInstamart() {
  if (instamartCart.length === 0) {
    throw new McpError("TOOL_ERROR", "Cannot check out an empty mock cart.");
  }
  const cart = buildInstamartCartPayload();
  const total = cart.items.reduce(
    (sum, item) => sum + item.discountedFinalPrice * item.quantity,
    0,
  );
  return {
    orderId: "mock_instamart_order_2001",
    status: "CONFIRMED",
    paymentMethod: "Cash",
    cartTotal: total + 19,
    addressId: MOCK_ADDRESS.id,
    deliveryAddress: MOCK_ADDRESS.addressLine,
    deliveryLabel: "12 mins",
  };
}

function trackInstamartOrder(args: Record<string, unknown>) {
  return {
    orderId: asString(args.orderId, "mock_instamart_order_2001"),
    status: "ON_THE_WAY",
    etaText: "9 mins",
    deliveryBy: MOCK_NOW + 9 * 60 * 1000,
    serverNow: MOCK_NOW,
  };
}

function foodMock(tool: string, args: Record<string, unknown>): unknown {
  switch (tool) {
    case "search_menu":
      return searchMenu(args);
    case "search_restaurants":
      return searchRestaurants(args);
    case "get_restaurant_menu":
      return getRestaurantMenu(args);
    case "get_addresses":
      return getAddresses();
    case "update_food_cart":
      return updateFoodCart(args);
    case "get_food_cart":
      return buildFoodCartPayload();
    case "place_food_order":
      return placeFoodOrder();
    case "get_food_delivery_status":
      return getFoodDeliveryStatus(args);
    default:
      throw new McpError("TOOL_ERROR", `No mock for food tool ${tool}.`);
  }
}

function instamartMock(tool: string, args: Record<string, unknown>): unknown {
  switch (tool) {
    case "search_products":
      return searchProducts(args);
    case "update_cart":
      return updateInstamartCart(args);
    case "get_cart":
      return buildInstamartCartPayload();
    case "checkout":
      return checkoutInstamart();
    case "track_order":
    case "get_delivery_status":
      return trackInstamartOrder(args);
    case "clear_cart":
      instamartCart = [];
      return buildInstamartCartPayload();
    default:
      throw new McpError(
        "TOOL_ERROR",
        `No mock for instamart tool ${tool}.`,
      );
  }
}

function dineoutMock(tool: string): unknown {
  switch (tool) {
    case "search_restaurants_dineout":
      return { restaurants: MOCK_DINEOUT_RESTAURANTS };
    default:
      throw new McpError("TOOL_ERROR", `No mock for dineout tool ${tool}.`);
  }
}

function scenesMock(tool: string): unknown {
  switch (tool) {
    case "discover_events":
      return { events: MOCK_EVENTS };
    default:
      throw new McpError("TOOL_ERROR", `No mock for scenes tool ${tool}.`);
  }
}

export function mockMcpCall(
  server: McpServer,
  tool: string,
  args: Record<string, unknown> = {},
): unknown {
  switch (server) {
    case "food":
      return foodMock(tool, args);
    case "instamart":
      return instamartMock(tool, args);
    case "dineout":
      return dineoutMock(tool);
    case "scenes":
      return scenesMock(tool);
  }
}
