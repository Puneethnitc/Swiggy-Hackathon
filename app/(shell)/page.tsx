import Link from "next/link";
import { Suspense } from "react";
import { clientEnv } from "@/shared/config/env";
import { getCampusProfile } from "@/shared/auth/profile";
import { getAddresses, searchRestaurants } from "@/shared/mcp/tools/food";
import type { Restaurant } from "@/shared/mcp/tools/types";
import { CampusPassCard } from "@/shared/ui/campus-pass";
import { CampusStudents } from "@/shared/ui/campus-students";
import { NutriBot } from "@/shared/ui/nutri-bot";
import { NutriCartPanel } from "@/features/feature-3/components/nutri-cart";

type DeliveryStatus =
  | { connected: true; id: string; label: string; address: string }
  | { connected: false };

const SWIGGY_BANNER =
  "https://media-assets.swiggy.com/swiggy/image/upload/fl_lossy,f_auto,q_auto,w_288,h_360/MERCHANDISING_BANNERS/IMAGES/MERCH/2024/7/2/6ef07bda-b707-48ea-9b14-2594071593d1_";

const FOOD_CATEGORIES = [
  { label: "Biryani", image: `${SWIGGY_BANNER}Biryani.png`, query: "biryani" },
  { label: "Pizzas", image: `${SWIGGY_BANNER}Pizzas.png`, query: "pizza" },
  { label: "Dosa", image: `${SWIGGY_BANNER}Dosa.png`, query: "dosa" },
  { label: "Chinese", image: `${SWIGGY_BANNER}Chinese.png`, query: "chinese" },
  { label: "Momos", image: `${SWIGGY_BANNER}Momos.png`, query: "momos" },
  { label: "Paratha", image: `${SWIGGY_BANNER}Paratha.png`, query: "paratha" },
  { label: "Noodles", image: `${SWIGGY_BANNER}Noodles.png`, query: "noodles" },
  { label: "Desserts", image: `${SWIGGY_BANNER}Desserts.png`, query: "dessert" },
  { label: "Idli", image: `${SWIGGY_BANNER}Idli.png`, query: "idli" },
  { label: "Kebabs", image: `${SWIGGY_BANNER}Kebabs.png`, query: "kebab" },
] as const;

const CACHE_TTL_MS = 2 * 60 * 1000;
const deliveryCache = new Map<
  string,
  { value: DeliveryStatus; expiresAt: number }
>();
const restaurantCache = new Map<
  string,
  { value: Restaurant[]; expiresAt: number }
>();

async function getDeliveryStatus(cacheKey: string): Promise<DeliveryStatus> {
  const cached = deliveryCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }
  try {
    const addresses = await getAddresses();
    const primary = addresses.find((address) => address.id !== "");
    const value: DeliveryStatus = primary
      ? {
          connected: true,
          id: primary.id,
          label: primary.label || "Saved address",
          address: primary.addressLine,
        }
      : { connected: false };
    deliveryCache.set(cacheKey, { value, expiresAt: Date.now() + CACHE_TTL_MS });
    return value;
  } catch {
    return cached?.value ?? { connected: false };
  }
}

async function getNearbyRestaurants(
  addressId?: string,
): Promise<Restaurant[]> {
  if (!addressId) return [];
  const cached = restaurantCache.get(addressId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }
  try {
    const result = await searchRestaurants({
      query: "biryani",
      addressId,
    });
    const value = result.restaurants.slice(0, 8);
    restaurantCache.set(addressId, {
      value,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });
    return value;
  } catch {
    return cached?.value ?? [];
  }
}

async function NearbyRestaurantsSection({
  addressId,
  heading,
}: {
  addressId: string;
  heading: string;
}) {
  const restaurants = await getNearbyRestaurants(addressId);
  return <RestaurantStrip restaurants={restaurants} heading={heading} />;
}

function RestaurantStripSkeleton() {
  return (
    <section className="space-y-4 border-t border-border pt-10" aria-busy="true">
      <div className="h-7 w-72 animate-pulse rounded-lg bg-border/60" />
      <div className="flex gap-5 overflow-hidden pb-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="w-[240px] shrink-0 space-y-2.5">
            <div className="h-[155px] animate-pulse rounded-2xl bg-border/60" />
            <div className="h-4 w-3/4 animate-pulse rounded bg-border/60" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-border/40" />
          </div>
        ))}
      </div>
    </section>
  );
}

function HeroCards() {
  return (
    <div className="mx-auto mt-9 grid max-w-4xl gap-5 md:grid-cols-2">
      <Link
        href="/group-orders"
        className="group relative flex min-h-[250px] flex-col justify-between overflow-hidden rounded-[28px] bg-white p-7 text-left shadow-[0_14px_34px_rgb(0_0_0_/_0.14)] transition-transform duration-200 hover:-translate-y-0.5 sm:min-h-[270px] sm:p-8"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-10 -right-10 size-60 rounded-full bg-primary-soft/85 sm:size-64"
        />

        <div className="relative z-10 max-w-[55%] space-y-2.5">
          <h2 className="text-3xl font-black uppercase leading-[1.05] tracking-tight text-[#3e4152] sm:text-[32px]">
            Group Orders
          </h2>
          <div className="flex flex-wrap gap-1.5">
            <span className="inline-flex rounded-pill bg-primary-soft px-2.5 py-1 text-[11px] font-bold text-primary-strong">
              One shared cart
            </span>
            <span className="inline-flex rounded-pill bg-mint-soft px-2.5 py-1 text-[11px] font-bold text-mint">
              Split delivery
            </span>
          </div>
        </div>

        <span className="relative z-10 mt-8 inline-flex w-fit items-center gap-1.5 rounded-pill bg-primary px-6 py-2.5 text-sm font-bold text-white transition-colors group-hover:bg-primary-strong">
          Explore
          <span aria-hidden="true">→</span>
        </span>

        <CampusStudents className="pointer-events-none absolute -bottom-2 -right-2 w-[62%] max-w-[260px] transition-transform duration-300 group-hover:scale-105" />
      </Link>

      <Link
        href="/nutri"
        className="group relative flex min-h-[250px] flex-col justify-between overflow-hidden rounded-[28px] bg-white p-7 text-left shadow-[0_14px_34px_rgb(0_0_0_/_0.14)] transition-transform duration-200 hover:-translate-y-0.5 sm:min-h-[270px] sm:p-8"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-10 -right-10 size-60 rounded-full bg-primary-soft/85 sm:size-64"
        />

        <div className="relative z-10 max-w-[55%] space-y-2.5">
          <h2 className="text-3xl font-black uppercase leading-[1.05] tracking-tight text-[#3e4152] sm:text-[32px]">
            Nutri
          </h2>
          <div className="flex flex-wrap gap-1.5">
            <span className="inline-flex rounded-pill bg-primary-soft px-2.5 py-1 text-[11px] font-bold text-primary-strong">
              AI meal coach
            </span>
            <span className="inline-flex rounded-pill bg-mint-soft px-2.5 py-1 text-[11px] font-bold text-mint">
              Macros &amp; budget
            </span>
          </div>
        </div>

        <span className="relative z-10 mt-8 inline-flex w-fit items-center gap-1.5 rounded-pill bg-primary px-6 py-2.5 text-sm font-bold text-white transition-colors group-hover:bg-primary-strong">
          Explore
          <span aria-hidden="true">→</span>
        </span>

        <NutriBot
          withFood
          className="pointer-events-none absolute -bottom-1 right-0 w-[60%] max-w-[248px] transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-105"
        />
      </Link>
    </div>
  );
}

function SearchAndLocationBar({
  locationText,
  locationHref,
}: {
  locationText: string;
  locationHref: string;
}) {
  return (
    <div className="mx-auto mt-7 flex max-w-3xl flex-col gap-3 sm:flex-row">
      <Link
        href={locationHref}
        className="flex min-h-[54px] items-center gap-2.5 rounded-2xl bg-white px-4 text-left text-sm font-medium text-[#3e4152] shadow-[0_6px_20px_rgb(0_0_0_/_0.08)] sm:w-[40%]"
      >
        <svg
          aria-hidden="true"
          className="size-5 shrink-0 text-primary"
          viewBox="0 0 24 24"
          fill="currentColor"
        >
          <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z" />
        </svg>
        <span className="truncate">{locationText}</span>
        <svg
          aria-hidden="true"
          className="ml-auto size-4 shrink-0 text-[#686b78]"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </Link>

      <form
        action="/group-orders/new"
        className="flex min-h-[54px] flex-1 items-center gap-2 rounded-2xl bg-white px-4 shadow-[0_6px_20px_rgb(0_0_0_/_0.08)]"
      >
        <input
          type="text"
          name="q"
          placeholder="Search for restaurant, item or more"
          className="w-full bg-transparent text-sm text-[#3e4152] outline-none placeholder:text-[#7e808c]"
        />
        <button
          type="submit"
          aria-label="Search restaurants"
          className="grid size-9 shrink-0 place-items-center rounded-full text-[#686b78] transition-colors hover:bg-surface hover:text-primary"
        >
          <svg
            aria-hidden="true"
            className="size-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
        </button>
      </form>
    </div>
  );
}

function RestaurantStrip({
  restaurants,
  heading,
}: {
  restaurants: Restaurant[];
  heading: string;
}) {
  if (restaurants.length === 0) return null;

  return (
    <section className="space-y-4 border-t border-border pt-10">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-xl font-extrabold tracking-tight text-[#1c1c1c] sm:text-2xl">
          {heading}
        </h2>
        <Link
          href="/group-orders/new"
          className="text-sm font-bold text-primary hover:underline"
        >
          Start group order
        </Link>
      </div>

      <div className="flex gap-5 overflow-x-auto pb-3 [scrollbar-width:thin]">
        {restaurants.map((restaurant) => (
          <Link
            key={restaurant.id}
            href={`/group-orders/new?storeId=${encodeURIComponent(restaurant.id)}&storeName=${encodeURIComponent(restaurant.name)}`}
            className="group w-[240px] shrink-0 space-y-2.5"
          >
            <div className="relative h-[155px] overflow-hidden rounded-2xl bg-surface">
              {restaurant.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={restaurant.imageUrl}
                  alt={restaurant.name}
                  className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              ) : (
                <div className="grid size-full place-items-center text-3xl">
                  🍽️
                </div>
              )}
              {restaurant.offer ? (
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent px-3 pb-2 pt-8">
                  <span className="text-sm font-black uppercase tracking-tight text-white">
                    {restaurant.offer}
                  </span>
                </div>
              ) : null}
            </div>

            <div className="space-y-0.5 px-1">
              <p className="truncate text-[16px] font-bold text-[#1c1c1c]">
                {restaurant.name}
              </p>
              <p className="flex items-center gap-1.5 text-sm font-semibold text-[#3e4152]">
                <span className="inline-flex size-4 items-center justify-center rounded-full bg-mint text-[10px] font-bold text-white">
                  ★
                </span>
                <span>
                  {restaurant.avgRating && restaurant.avgRating > 0
                    ? restaurant.avgRating.toFixed(1)
                    : "New"}
                </span>
                {restaurant.etaMinutes && restaurant.etaMinutes > 0 ? (
                  <>
                    <span>·</span>
                    <span>{restaurant.etaMinutes} mins</span>
                  </>
                ) : null}
              </p>
              {restaurant.cuisines.length > 0 ? (
                <p className="truncate text-[13px] text-[#686b78]">
                  {restaurant.cuisines.join(", ")}
                </p>
              ) : null}
              {restaurant.areaName ? (
                <p className="truncate text-[13px] text-[#686b78]">
                  {restaurant.areaName}
                </p>
              ) : null}
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

function CategoriesRow() {
  return (
    <section className="space-y-4">
      <h2 className="text-xl font-extrabold tracking-tight text-[#1c1c1c] sm:text-2xl">
        What&apos;s on your mind?
      </h2>
      <div className="flex gap-4 overflow-x-auto pb-2 [scrollbar-width:thin]">
        {FOOD_CATEGORIES.map((category) => (
          <Link
            key={category.label}
            href={`/group-orders/new?q=${encodeURIComponent(category.query)}`}
            className="group flex shrink-0 flex-col items-center gap-1"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={category.image}
              alt={category.label}
              loading="lazy"
              className="h-[132px] w-[112px] rounded-2xl object-cover transition-transform duration-200 group-hover:-translate-y-0.5 sm:h-[144px] sm:w-[120px]"
            />
          </Link>
        ))}
      </div>
    </section>
  );
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ campus?: string }>;
}) {
  const { campus } = await searchParams;
  const profile = await getCampusProfile();

  if (!profile) {
    return (
      <div className="space-y-12">
        <section className="relative left-1/2 right-1/2 -ml-[50vw] -mr-[50vw] -mt-6 w-screen overflow-hidden bg-primary px-4 pb-14 pt-12 text-center text-white sm:pb-16 sm:pt-14">
          <div className="mx-auto max-w-5xl">
            <h1 className="mx-auto max-w-2xl text-balance text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl">
              Order together. Eat smarter. Swiggy it!
            </h1>

            <SearchAndLocationBar
              locationText="Enter your campus location"
              locationHref="#signin"
            />

            <HeroCards />
          </div>
        </section>

        <section id="signin" className="mx-auto max-w-2xl scroll-mt-24">
          <CampusPassCard
            domains={clientEnv.campusEmailDomains}
            highlight={campus === "required"}
          />
        </section>
      </div>
    );
  }

  const delivery = await getDeliveryStatus(profile.email);
  const campusLabel = profile.collegeName || "Your Campus";

  return (
    <div className="space-y-10">
      <section className="relative left-1/2 right-1/2 -ml-[50vw] -mr-[50vw] -mt-6 w-screen overflow-hidden bg-primary px-4 pb-14 pt-10 text-center text-white sm:pb-16 sm:pt-12">
        <div className="mx-auto max-w-5xl">
          <h1 className="mx-auto max-w-2xl text-balance text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl">
            Order together. Eat smarter. Swiggy it!
          </h1>

          <SearchAndLocationBar
            locationText={
              delivery.connected
                ? `${delivery.label} · ${delivery.address}`
                : "Connect Swiggy to set location"
            }
            locationHref={
              delivery.connected
                ? "/group-orders/new"
                : "/api/auth/swiggy/connect?next=/"
            }
          />

          <HeroCards />
        </div>
      </section>

      <CategoriesRow />

      {delivery.connected ? (
        <Suspense fallback={<RestaurantStripSkeleton />}>
          <NearbyRestaurantsSection
            addressId={delivery.id}
            heading={`Top restaurants near ${campusLabel}`}
          />
        </Suspense>
      ) : null}

      <NutriCartPanel />
    </div>
  );
}
