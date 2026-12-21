"use client";

import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/shared/lib/cn";

type BotMood = "happy" | "wink" | "surprised";

/**
 * Reusable interactive orange EVE-inspired mascot for Nutri.
 * Eyes subtly track the cursor; clicking triggers a playful hop and wink/mood cycle.
 */
export function NutriBot({
  className,
  withFood = true,
  interactive = true,
  label = "Nutri assistant robot",
}: {
  className?: string;
  withFood?: boolean;
  interactive?: boolean;
  label?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [look, setLook] = useState({ x: 0, y: 0 });
  const [mood, setMood] = useState<BotMood>("happy");
  const [hopping, setHopping] = useState(false);

  useEffect(() => {
    if (!interactive) return;

    function handleMove(event: MouseEvent) {
      const el = wrapperRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = event.clientX - cx;
      const dy = event.clientY - cy;
      const dist = Math.hypot(dx, dy) || 1;
      const strength = Math.min(1, dist / 260);
      setLook({
        x: (dx / dist) * 4.2 * strength,
        y: (dy / dist) * 2.6 * strength,
      });
    }

    window.addEventListener("mousemove", handleMove, { passive: true });
    return () => window.removeEventListener("mousemove", handleMove);
  }, [interactive]);

  useEffect(() => {
    if (!hopping) return;
    const timer = window.setTimeout(() => setHopping(false), 580);
    return () => window.clearTimeout(timer);
  }, [hopping]);

  useEffect(() => {
    if (mood === "happy") return;
    const timer = window.setTimeout(() => setMood("happy"), 1200);
    return () => window.clearTimeout(timer);
  }, [mood]);

  function handleClick() {
    if (!interactive) return;
    setHopping(true);
    setMood((current) => (current === "wink" ? "surprised" : "wink"));
  }

  const shellId = `${uid}-shell`;
  const headId = `${uid}-head`;
  const visorId = `${uid}-visor`;
  const armId = `${uid}-arm`;
  const glowId = `${uid}-glow`;

  return (
    <div
      ref={wrapperRef}
      onClick={handleClick}
      role={interactive ? "button" : undefined}
      tabIndex={interactive ? 0 : undefined}
      onKeyDown={
        interactive
          ? (event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                handleClick();
              }
            }
          : undefined
      }
      title={interactive ? "Say hi to Nutri!" : undefined}
      aria-label={interactive ? `${label} — click to say hi` : label}
      className={cn(
        "inline-block outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:rounded-full",
        interactive && "cursor-pointer",
        hopping ? "nutri-hop" : "nutri-float",
        className,
      )}
    >
      <svg
        viewBox="0 0 180 180"
        fill="none"
        className="size-full select-none overflow-visible"
      >
        <defs>
          <linearGradient id={shellId} x1="50" y1="30" x2="130" y2="155" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ff7433" />
            <stop offset="55%" stopColor="#ff5200" />
            <stop offset="100%" stopColor="#d94200" />
          </linearGradient>
          <linearGradient id={headId} x1="52" y1="22" x2="128" y2="82" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ff8547" />
            <stop offset="50%" stopColor="#ff5200" />
            <stop offset="100%" stopColor="#dc4400" />
          </linearGradient>
          <linearGradient id={visorId} x1="60" y1="40" x2="120" y2="74" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1b2230" />
            <stop offset="100%" stopColor="#0b0f18" />
          </linearGradient>
          <linearGradient id={armId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ff8c52" />
            <stop offset="100%" stopColor="#e54700" />
          </linearGradient>
          <filter id={glowId} x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="2.2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Soft hover shadow */}
        <ellipse cx="90" cy="164" rx="34" ry="7" fill="#000" fillOpacity="0.12" />

        {/* Left floating arm */}
        <path
          d="M44 96C34 106 32 122 39 133C42 138 49 136 49 129C49 119 52 108 57 100C59 95 50 90 44 96Z"
          fill={`url(#${armId})`}
        />

        {/* Right floating arm */}
        {withFood ? (
          <path
            d="M124 100C132 106 138 112 146 114C152 115 154 123 148 126C138 130 128 124 120 113C117 108 119 97 124 100Z"
            fill={`url(#${armId})`}
          />
        ) : (
          <path
            d="M136 96C146 106 148 122 141 133C138 138 131 136 131 129C131 119 128 108 123 100C121 95 130 90 136 96Z"
            fill={`url(#${armId})`}
          />
        )}

        {/* Sleek EVE-inspired tapered oval body */}
        <path
          d="M90 82C65 82 52 102 58 126C63 146 77 154 90 154C103 154 117 146 122 126C128 102 115 82 90 82Z"
          fill={`url(#${shellId})`}
        />
        <path
          d="M68 96C64 106 64 120 69 131"
          stroke="#ffffff"
          strokeOpacity="0.45"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        {/* Mint nutrition leaf emblem on chest */}
        <path
          d="M90 113C90 105 97 101 102 102C102 109 98 116 90 116C90 115 90 114 90 113Z"
          fill="#7ef2b8"
        />
        <path
          d="M90 116C93 111 97 107 100 104"
          stroke="#0f8a5f"
          strokeWidth="1.6"
          strokeLinecap="round"
        />

        {/* Detached floating head */}
        <g style={{ transform: `translate(${look.x * 0.45}px, ${look.y * 0.4}px)`, transition: "transform 120ms ease-out" }}>
          <path
            d="M90 22C66 22 50 38 50 56C50 70 66 78 90 78C114 78 130 70 130 56C130 38 114 22 90 22Z"
            fill={`url(#${headId})`}
          />
          <path
            d="M65 34C73 28 84 26 95 27"
            stroke="#ffffff"
            strokeOpacity="0.45"
            strokeWidth="4"
            strokeLinecap="round"
          />

          {/* Dark glossy visor */}
          <path
            d="M90 36C72 36 58 45 58 56C58 65 71 70 90 70C109 70 122 65 122 56C122 45 108 36 90 36Z"
            fill={`url(#${visorId})`}
          />
          <path
            d="M70 43C77 40 85 39 92 39"
            stroke="#ffffff"
            strokeOpacity="0.22"
            strokeWidth="2.5"
            strokeLinecap="round"
          />

          {/* Interactive glowing eyes */}
          <g
            filter={`url(#${glowId})`}
            style={{
              transform: `translate(${look.x}px, ${look.y}px)`,
              transition: "transform 90ms ease-out",
            }}
          >
            {mood === "wink" ? (
              <>
                <ellipse cx="76" cy="54" rx="7.5" ry="5" transform="rotate(-8 76 54)" fill="#7cf7ff" />
                <path d="M97 55C100 50 107 50 110 55" stroke="#7cf7ff" strokeWidth="3.2" strokeLinecap="round" />
              </>
            ) : mood === "surprised" ? (
              <>
                <circle cx="76" cy="53" r="6.5" fill="#7cf7ff" />
                <circle cx="104" cy="53" r="6.5" fill="#7cf7ff" />
              </>
            ) : (
              <>
                <ellipse cx="76" cy="54" rx="7.5" ry="5" transform="rotate(-8 76 54)" fill="#7cf7ff" />
                <ellipse cx="104" cy="54" rx="7.5" ry="5" transform="rotate(8 104 54)" fill="#7cf7ff" />
              </>
            )}
          </g>

          {/* Expressive mouth */}
          {mood === "surprised" ? (
            <circle cx="90" cy="63" r="2.8" fill="#7cf7ff" fillOpacity="0.85" />
          ) : (
            <path
              d="M84 62C87 64.5 93 64.5 96 62"
              stroke="#7cf7ff"
              strokeOpacity="0.8"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          )}
        </g>

        {/* Optional fresh healthy food bowl held by NutriBot */}
        {withFood ? (
          <g transform="translate(116 84)">
            <path
              d="M4 26C4 40 16 49 28 49C40 49 52 40 52 26H4Z"
              fill="#ffffff"
              stroke="#e8e8e8"
              strokeWidth="2"
            />
            <rect x="2" y="23" width="52" height="5" rx="2.5" fill="#0f8a5f" />
            <circle cx="16" cy="20" r="8" fill="#16a34a" />
            <circle cx="29" cy="16" r="9" fill="#22c55e" />
            <circle cx="41" cy="20" r="7" fill="#4ade80" />
            <circle cx="21" cy="19" r="3.8" fill="#ff5200" />
            <circle cx="35" cy="18" r="3.5" fill="#facc15" />
            <path
              d="M22 6C20 3 24 0 22 -3"
              stroke="#ff5200"
              strokeOpacity="0.45"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M34 5C32 2 36 -1 34 -4"
              stroke="#ff5200"
              strokeOpacity="0.45"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </g>
        ) : null}
      </svg>
    </div>
  );
}
