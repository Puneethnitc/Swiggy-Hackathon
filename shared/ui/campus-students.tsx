import { cn } from "@/shared/lib/cn";

/**
 * Clean flat-vector illustration of three campus students sharing a food order.
 */
export function CampusStudents({
  className,
  label = "Students sharing a campus group order",
}: {
  className?: string;
  label?: string;
}) {
  return (
    <svg
      viewBox="0 0 180 160"
      fill="none"
      role="img"
      aria-label={label}
      className={cn("select-none", className)}
    >
      {/* Soft warm backdrop circle */}
      <circle cx="98" cy="96" r="66" fill="#fff4ec" />

      {/* Left student */}
      <g>
        {/* Body / hoodie */}
        <path
          d="M24 148C24 118 36 104 53 104C70 104 82 118 82 148H24Z"
          fill="#0f8a5f"
        />
        {/* Neck & head */}
        <rect x="47" y="92" width="12" height="14" rx="5" fill="#d99b72" />
        <circle cx="53" cy="76" r="18" fill="#e6ae85" />
        {/* Hair */}
        <path
          d="M35 76C35 61 44 53 55 54C66 55 72 64 71 75C66 67 59 64 49 66C42 67 38 71 35 76Z"
          fill="#2d2623"
        />
        {/* Smile */}
        <path
          d="M48 82C51 85 55 85 58 82"
          stroke="#4a2e20"
          strokeWidth="2"
          strokeLinecap="round"
        />
        {/* Backpack strap */}
        <path d="M38 108L43 148" stroke="#08593d" strokeWidth="4" strokeLinecap="round" />
      </g>

      {/* Right student */}
      <g>
        {/* Body / jacket */}
        <path
          d="M104 148C104 118 116 104 133 104C150 104 162 118 162 148H104Z"
          fill="#3e4152"
        />
        {/* Neck & head */}
        <rect x="127" y="92" width="12" height="14" rx="5" fill="#c9855a" />
        <circle cx="133" cy="76" r="18" fill="#d99a70" />
        {/* Hair */}
        <path
          d="M115 74C115 58 124 52 135 53C146 54 152 63 151 74C146 66 138 62 128 65C122 67 118 70 115 74Z"
          fill="#1f1b1a"
        />
        {/* Glasses */}
        <circle cx="126" cy="76" r="5" stroke="#1f1b1a" strokeWidth="1.8" />
        <circle cx="140" cy="76" r="5" stroke="#1f1b1a" strokeWidth="1.8" />
        <line x1="131" y1="76" x2="135" y2="76" stroke="#1f1b1a" strokeWidth="1.8" />
        {/* Smile */}
        <path
          d="M128 84C131 87 135 87 138 84"
          stroke="#4a2e20"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </g>

      {/* Center student (front) */}
      <g>
        {/* Body / Swiggy orange hoodie */}
        <path
          d="M60 154C60 116 74 100 93 100C112 100 126 116 126 154H60Z"
          fill="#ff5200"
        />
        {/* Hoodie collar */}
        <path
          d="M78 102C83 114 103 114 108 102"
          stroke="#ffffff"
          strokeOpacity="0.45"
          strokeWidth="3"
          strokeLinecap="round"
        />
        {/* Neck & head */}
        <rect x="87" y="86" width="12" height="16" rx="5" fill="#e1a278" />
        <circle cx="93" cy="68" r="20" fill="#f0ba94" />
        {/* Hair */}
        <path
          d="M73 67C73 50 83 43 96 44C108 45 114 55 113 67C107 58 99 54 88 57C81 59 77 62 73 67Z"
          fill="#261f1d"
        />
        {/* Happy eyes */}
        <circle cx="86" cy="68" r="2.2" fill="#261f1d" />
        <circle cx="100" cy="68" r="2.2" fill="#261f1d" />
        {/* Smile */}
        <path
          d="M86 76C90 80 96 80 100 76"
          stroke="#5c3422"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </g>

      {/* Shared food bag in front */}
      <g transform="translate(70 116)">
        <rect x="4" y="10" width="38" height="32" rx="6" fill="#d9a066" />
        <path
          d="M14 10C14 3 32 3 32 10"
          stroke="#b37b45"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <rect x="13" y="18" width="20" height="14" rx="4" fill="#ff5200" />
        <circle cx="23" cy="25" r="4" fill="#ffffff" />
      </g>
    </svg>
  );
}
