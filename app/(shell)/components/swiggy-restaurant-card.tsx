import Link from "next/link";
import { formatPaise } from "@/shared/lib/money";

// Server Component — Swiggy-style restaurant card
interface SwiggyRestaurantCardProps {
  id: string;
  name: string;
  imageUrl?: string | null;
  cuisines?: string[];
  avgRating?: number;
  costForTwoPaise?: number;
  offer?: string | null;
  areaName?: string | null;
  distanceKm?: number;
  etaMinutes?: number;
  href: string;
}

export function SwiggyRestaurantCard({
  id,
  name,
  imageUrl,
  cuisines,
  avgRating,
  costForTwoPaise,
  offer,
  areaName,
  distanceKm,
  etaMinutes,
  href,
}: SwiggyRestaurantCardProps) {
  const cuisinesText = cuisines?.slice(0, 2).join(" · ") || "";
  const ratingText = avgRating !== undefined ? avgRating.toFixed(1) : "—";
  const costText =
    costForTwoPaise !== undefined ? formatPaise(costForTwoPaise) : "—";

  return (
    <Link
      href={href}
      className="block"
    >
      <article className="relative flex flex-col h-full rounded-xl bg-white border border-swatch-light shadow-sm overflow-hidden group">
        {/* Image with overlay */}
        <div className="relative h-36 w-full overflow-hidden bg-swatch-light">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt=""
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-swatch-light">
              <span className="text-[10px] text-swatch-muted">No image</span>
            </div>
          )}
          {/* Offer badge - Swiggy green */}
          {offer && (
            <span className="absolute top-2 left-2 z-20 inline-flex items-center gap-1 rounded-md bg-swatch-green px-2 py-0.5 text-[9px] font-bold text-white shadow-sm">
              <span className="w-1 h-1 rounded-full bg-white" />
              {offer}
            </span>
          )}
          {/* ETA badge */}
          {etaMinutes !== undefined && (
            <span className="absolute bottom-2 left-2 z-20 inline-flex items-center gap-1 rounded-md bg-black/[60] px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-sm">
              <span className="w-1 h-1 rounded-full bg-white" />
              {etaMinutes} min
            </span>
          )}
          {/* Store name overlay */}
          <div className="absolute bottom-0 left-0 right-0 p-2 bg-gradient-to-t from-black/80 to-transparent z-10">
            <span className="text-sm font-bold text-white shadow-sm truncate">
              {name}
            </span>
          </div>
        </div>

        {/* Details */}
        <div className="p-2 flex flex-col gap-1">
          <div className="flex items-baseline gap-1">
            <span className="text-[10px] font-bold text-swatch-muted">
              {ratingText}
            </span>
            <span className="text-[10px] text-swatch-muted">
              · {costText} for two
            </span>
          </div>
          {cuisinesText ? (
            <p className="mt-0.5 text-[10px] text-swatch-muted truncate">
              {cuisinesText}
            </p>
          ) : null}
          {areaName && distanceKm !== undefined ? (
            <p className="mt-0.5 text-[10px] text-swatch-muted truncate">
              {areaName} · {distanceKm.toFixed(1)} km
            </p>
          ) : null}
        </div>
      </article>
    </Link>
  );
}
