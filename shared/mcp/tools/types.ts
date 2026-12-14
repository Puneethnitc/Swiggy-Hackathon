/**
 * Normalized, paise-safe shapes returned by the shared MCP wrappers. Feature
 * code imports these types only; wrappers themselves are server-side.
 */

export interface Dish {
  id: string;
  name: string;
  pricePaise: number;
  restaurantId: string;
  restaurantName: string;
  restaurantRating?: number;
  etaMinutes?: number;
  isVeg?: boolean;
  description?: string;
  imageUrl?: string;
  category?: string;
  isBestseller?: boolean;
}

export interface Restaurant {
  id: string;
  name: string;
  cuisines: string[];
  avgRating?: number;
  areaName?: string;
  distanceKm?: number;
  etaMinutes?: number;
  costForTwoPaise?: number;
  offer?: string;
  imageUrl?: string;
}

export interface RestaurantSearchResult {
  restaurants: Restaurant[];
  dishes: Dish[];
}

export interface MenuSection {
  title: string;
  items: Dish[];
}

export interface StoreMenu {
  restaurant: Restaurant;
  sections: MenuSection[];
}

export interface Address {
  id: string;
  label: string;
  addressLine: string;
}

export interface FoodCartLine {
  menuItemId: string;
  name: string;
  qty: number;
  unitPricePaise: number;
  lineTotalPaise: number;
  imageUrl?: string;
}

export interface FoodCart {
  restaurantId?: string;
  restaurantName?: string;
  items: FoodCartLine[];
  itemTotalPaise: number;
  deliveryFeePaise: number;
  totalPaise: number;
}

export interface PlacedOrder {
  orderId: string;
  status: string;
  restaurantName?: string;
  totalPaise?: number;
  etaText?: string;
  deliveryAddress?: string;
}

export interface DeliveryStatus {
  orderId: string;
  statusText?: string;
  etaText?: string;
  delivered: boolean;
  cancelled: boolean;
  pollIntervalSec?: number;
  deliveryBy?: string;
}

export interface InstamartVariant {
  spinId: string;
  skuId: string;
  label: string;
  pricePaise: number;
  mrpPaise?: number;
  inStock: boolean;
  imageUrl?: string;
}

export interface InstamartProduct {
  productId: string;
  name: string;
  brand: string;
  imageUrl?: string;
  variants: InstamartVariant[];
}

export interface InstamartCartLine {
  spinId: string;
  skuId: string;
  name: string;
  qty: number;
  unitPricePaise: number;
  lineTotalPaise: number;
  imageUrl?: string;
}

export interface InstamartCart {
  items: InstamartCartLine[];
  itemTotalPaise: number;
  deliveryFeePaise: number;
  totalPaise: number;
}

export interface DineoutRestaurant {
  id: string;
  name: string;
  cuisines: string[];
  avgRating?: number;
  areaName?: string;
  distanceKm?: number;
}

export interface CampusEvent {
  id: string;
  title: string;
  genre?: string;
  venueName?: string;
  date?: string;
  startingPricePaise?: number;
}
