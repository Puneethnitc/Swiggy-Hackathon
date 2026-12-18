import { DEMO_CAMPUS } from "@/shared/config/demo";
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
  Address,
  DeliveryStatus,
  Dish,
  FoodCart,
  FoodCartLine,
  MenuSection,
  PlacedOrder,
  Restaurant,
  RestaurantSearchResult,
  StoreMenu,
} from "@/shared/mcp/tools/types";

const FOOD = "food" as const;

function locationArgs(input: {
  addressId?: string;
  latitude?: number;
  longitude?: number;
}): Record<string, unknown> {
  if (input.addressId) return { addressId: input.addressId };
  return {
    latitude: input.latitude ?? DEMO_CAMPUS.lat,
    longitude: input.longitude ?? DEMO_CAMPUS.lng,
  };
}

function mapRestaurant(raw: unknown): Restaurant {
  const value = asRecord(raw);
  return {
    id: asString(value.id),
    name: asString(value.name, "Restaurant"),
    cuisines: asArray(value.cuisines).map((cuisine) => asString(cuisine)),
    avgRating: asNumber(value.avgRating),
    areaName: asOptionalString(value.areaName),
    distanceKm: asNumber(value.distanceKm),
    etaMinutes: asNumber(value.deliveryTimeMinutes),
    costForTwoPaise: priceToPaise(value.costForTwo),
    offer: asOptionalString(value.offer),
    imageUrl: asOptionalString(value.imageUrl),
  };
}

function mapDish(
  raw: unknown,
  context?: { restaurantId?: string; restaurantName?: string },
): Dish {
  const value = asRecord(raw);
  return {
    id: asString(value.menu_item_id ?? value.id),
    name: asString(value.name, "Dish"),
    pricePaise: priceToPaise(value.price),
    restaurantId:
      asString(value.restaurant_id ?? value.restaurantId) ||
      context?.restaurantId ||
      "",
    restaurantName:
      asString(value.restaurant_name ?? value.restaurantName) ||
      context?.restaurantName ||
      "",
    restaurantRating: asNumber(value.restaurantRating ?? value.rating),
    etaMinutes: asNumber(value.deliveryTimeMinutes),
    isVeg: asBoolean(value.isVeg),
    description: asOptionalString(value.description),
    imageUrl: asOptionalString(value.imageUrl),
    category: asOptionalString(value.category),
    isBestseller: asBoolean(value.isBestseller) ?? false,
  };
}

export async function searchDishes(input: {
  query: string;
  addressId?: string;
  latitude?: number;
  longitude?: number;
  vegFilter?: 0 | 1;
}): Promise<Dish[]> {
  return runMcpTool(
    FOOD,
    "search_menu",
    {
      query: input.query,
      ...locationArgs(input),
      ...(input.vegFilter !== undefined ? { vegFilter: input.vegFilter } : {}),
    },
    (raw) =>
      asArray(unwrapData(raw).items)
        .map((dish) => mapDish(dish))
        .filter((dish) => dish.id !== ""),
    { retry: true },
  );
}

export async function searchRestaurants(input: {
  query: string;
  addressId?: string;
  latitude?: number;
  longitude?: number;
}): Promise<RestaurantSearchResult> {
  return runMcpTool(
    FOOD,
    "search_restaurants",
    { query: input.query, ...locationArgs(input) },
    (raw) => {
      const data = unwrapData(raw);
      return {
        restaurants: asArray(data.restaurants).map(mapRestaurant),
        dishes: asArray(data.dishes)
          .map((dish) => mapDish(dish))
          .filter((dish) => dish.id !== ""),
      };
    },
    { retry: true },
  );
}

export async function getRestaurantMenu(input: {
  restaurantId: string;
  addressId?: string;
  latitude?: number;
  longitude?: number;
}): Promise<StoreMenu> {
  return runMcpTool(
    FOOD,
    "get_restaurant_menu",
    { restaurantId: input.restaurantId, ...locationArgs(input) },
    (raw) => {
      const data = unwrapData(raw);
      const restaurant = mapRestaurant(data.restaurant);
      const sections: MenuSection[] = [];
      for (const rawCategory of asArray(data.categories)) {
        const category = asRecord(rawCategory);
        const subcategories = asArray(category.subcategories);
        const groups =
          subcategories.length > 0
            ? subcategories.map((sub) => asRecord(sub))
            : [category];
        for (const group of groups) {
          sections.push({
            title: asString(group.title, "Menu"),
            items: asArray(group.items)
              .map((item) =>
                mapDish(item, {
                  restaurantId: restaurant.id,
                  restaurantName: restaurant.name,
                }),
              )
              .filter((dish) => dish.id !== ""),
          });
        }
      }
      return { restaurant, sections };
    },
    { retry: true },
  );
}

/**
 * Create a saved delivery address for the authenticated Swiggy user. Used when
 * the account has no saved address yet (get_addresses returns total 0 and
 * resolutionSource "no_saved_address"): the Swiggy docs require the full
 * address plus the account holder name/phone, and return the new addressId.
 */
export async function createAddress(input: {
  fullAddress: string;
  addressLine: string;
  addressLine2: string;
  city: string;
  postalCode: string;
  addressCategory:
    | "HOME"
    | "WORK"
    | "OFFICE"
    | "FRIENDS_AND_FAMILY"
    | "OTHER";
  addressTag?: string;
  userName: string;
  userPhone: string;
}): Promise<string> {
  return runMcpTool(
    FOOD,
    "create_address",
    {
      fullAddress: input.fullAddress,
      addressLine: input.addressLine,
      addressLine2: input.addressLine2,
      city: input.city,
      postalCode: input.postalCode,
      addressCategory: input.addressCategory,
      ...(input.addressTag ? { addressTag: input.addressTag } : {}),
      userName: input.userName,
      userPhone: input.userPhone,
    },
    (raw) => asString(unwrapData(raw).addressId),
  );
}

export async function getAddresses(): Promise<Address[]> {
  return runMcpTool(
    FOOD,
    "get_addresses",
    {},
    (raw) => {
      return asArray(unwrapData(raw).addresses).map((value) => {
        const address = asRecord(value);
        return {
          id: asString(address.id),
          label:
            asOptionalString(address.addressTag) ??
            asOptionalString(address.addressCategory) ??
            "Saved address",
          addressLine: asString(address.addressLine),
        };
      });
    },
    { retry: true },
  );
}

export interface FoodCartInput {
  menuItemId: string;
  quantity: number;
}

export async function updateFoodCart(input: {
  restaurantId: string;
  restaurantName?: string;
  addressId: string;
  items: FoodCartInput[];
}): Promise<FoodCart> {
  return runMcpTool(
    FOOD,
    "update_food_cart",
    {
      restaurantId: input.restaurantId,
      ...(input.restaurantName ? { restaurantName: input.restaurantName } : {}),
      addressId: input.addressId,
      cartItems: input.items.map((item) => ({
        menu_item_id: item.menuItemId,
        quantity: item.quantity,
      })),
    },
    mapFoodCart,
  );
}

export async function getFoodCart(input: {
  addressId: string;
  restaurantName?: string;
}): Promise<FoodCart> {
  return runMcpTool(
    FOOD,
    "get_food_cart",
    {
      addressId: input.addressId,
      ...(input.restaurantName ? { restaurantName: input.restaurantName } : {}),
    },
    mapFoodCart,
    { retry: true },
  );
}

function mapFoodCart(raw: unknown): FoodCart {
  const data = unwrapData(raw);
  const restaurant = asRecord(data.restaurant);
  const items: FoodCartLine[] = asArray(data.items).map((value) => {
    const item = asRecord(value);
    const qty = Math.max(1, Math.trunc(asNumber(item.quantity) ?? 1));
    const lineTotalPaise = priceToPaise(
      item.final_price ?? item.total ?? item.subtotal,
    );
    return {
      menuItemId: asString(item.menu_item_id),
      name: asString(item.name, "Item"),
      qty,
      unitPricePaise: Math.round(lineTotalPaise / qty),
      lineTotalPaise,
      imageUrl: asOptionalString(item.imageUrl),
    };
  });
  const pricing = asRecord(data.pricing);
  const itemTotalPaise =
    priceToPaise(pricing.item_total) ||
    items.reduce((sum, item) => sum + item.lineTotalPaise, 0);
  const deliveryFeePaise = priceToPaise(pricing.delivery_charge);
  const totalPaise =
    priceToPaise(pricing.to_pay) || itemTotalPaise + deliveryFeePaise;
  return {
    restaurantId: asOptionalString(restaurant.id),
    restaurantName: asOptionalString(restaurant.name),
    items,
    itemTotalPaise,
    deliveryFeePaise,
    totalPaise,
  };
}

export async function placeFoodOrder(input: {
  addressId: string;
  paymentMethod?: string;
  noteToRestaurant?: string;
}): Promise<PlacedOrder> {
  return runMcpTool(
    FOOD,
    "place_food_order",
    {
      addressId: input.addressId,
      ...(input.paymentMethod
        ? { paymentMethod: input.paymentMethod }
        : {}),
      ...(input.noteToRestaurant
        ? { noteToRestaurant: input.noteToRestaurant }
        : {}),
    },
    (raw) => {
      const data = unwrapData(raw);
      const total = priceToPaise(
        data.totalAmount ?? asRecord(data).total,
      );
      return {
        orderId: asString(data.orderId, "unknown"),
        status: asString(data.status, "UNKNOWN"),
        restaurantName:
          asOptionalString(data.restaurantName) ??
          asOptionalString(asRecord(data.restaurant).name),
        totalPaise: total || undefined,
        etaText: asOptionalString(data.estimatedDelivery),
        deliveryAddress: asOptionalString(data.deliveryAddress),
      };
    },
  );
}

export async function getFoodDeliveryStatus(input: {
  orderId: string;
}): Promise<DeliveryStatus> {
  return runMcpTool(
    FOOD,
    "get_food_delivery_status",
    { orderId: input.orderId },
    (raw) => mapDeliveryStatus(raw, input.orderId),
    { retry: true },
  );
}

function mapDeliveryStatus(raw: unknown, orderId: string): DeliveryStatus {
  const data = unwrapData(raw);
  const deliveryByMs = asNumber(data.deliveryBy);
  return {
    orderId: asString(data.orderId, orderId),
    statusText: asOptionalString(data.statusText),
    etaText: asOptionalString(data.etaText),
    delivered: asBoolean(data.delivered) ?? false,
    cancelled: asBoolean(data.cancelled) ?? false,
    pollIntervalSec: asNumber(data.pollIntervalSec),
    deliveryBy: deliveryByMs
      ? new Date(deliveryByMs).toISOString()
      : undefined,
  };
}
