"use client";

import React, { useEffect, useState } from "react";

export interface DecoratedAvatarProps {
  src?: string | null;
  alt: string;
  size?: "sm" | "md" | "lg" | "xl";
  rank?: number;
  totalDonated?: number;
  points?: number;
  className?: string;
}

const SIZE_CONFIG = {
  sm: {
    box: "w-8 h-8",
    text: "text-xs font-bold",
    ringPad: "-inset-[2.5px]",
    ringInnerPad: "-inset-[4px]",
    auraPad: "-inset-[5px]",
    crownClass: "w-4 h-3 -top-2",
    cornerCrownClass: "w-3.5 h-2.5 -top-1.5 -right-1",
    starSize: "w-2 h-2",
  },
  md: {
    box: "w-10 h-10",
    text: "text-sm font-bold",
    ringPad: "-inset-[3px]",
    ringInnerPad: "-inset-[5px]",
    auraPad: "-inset-[6px]",
    crownClass: "w-5 h-3.5 -top-2.5",
    cornerCrownClass: "w-4 h-3 -top-1.5 -right-1",
    starSize: "w-2.5 h-2.5",
  },
  lg: {
    box: "w-14 h-14",
    text: "text-base font-black",
    ringPad: "-inset-[3.5px]",
    ringInnerPad: "-inset-[6px]",
    auraPad: "-inset-[8px]",
    crownClass: "w-6 h-4 -top-3",
    cornerCrownClass: "w-5 h-3.5 -top-2 -right-1",
    starSize: "w-3 h-3",
  },
  xl: {
    box: "w-16 h-16 sm:w-20 sm:h-20",
    text: "text-xl sm:text-2xl font-black",
    ringPad: "-inset-[4px]",
    ringInnerPad: "-inset-[7px]",
    auraPad: "-inset-[10px]",
    crownClass: "w-7 h-5 -top-3.5",
    cornerCrownClass: "w-5 h-3.5 -top-2 -right-1.5",
    starSize: "w-3.5 h-3.5",
  },
} as const;

function SparkleSvg({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 1L14.6 9.4L23 12L14.6 14.6L12 23L9.4 14.6L1 12L9.4 9.4L12 1Z" />
    </svg>
  );
}

function CrownSvg({
  variant,
  className,
}: {
  variant: "diamond" | "gold" | "flame";
  className?: string;
}) {
  const gradId = `ark-crown-${variant}`;
  const stops =
    variant === "diamond"
      ? ["#38bdf8", "#818cf8", "#f472b6"]
      : variant === "flame"
      ? ["#fde047", "#f59e0b", "#ef4444"]
      : ["#fef08a", "#fbbf24", "#d97706"];

  return (
    <svg
      viewBox="0 0 32 22"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none drop-shadow-[0_2px_6px_rgba(251,191,36,0.65)] ${className || ""}`}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="32" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={stops[0]} />
          <stop offset="50%" stopColor={stops[1]} />
          <stop offset="100%" stopColor={stops[2]} />
        </linearGradient>
      </defs>
      <path
        d="M3 18L1 6L9.5 11.5L16 2L22.5 11.5L31 6L29 18H3Z"
        fill={`url(#${gradId})`}
        stroke="rgba(255,255,255,0.75)"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <rect
        x="4"
        y="18.5"
        width="24"
        height="2.5"
        rx="1.2"
        fill={`url(#${gradId})`}
      />
      {variant === "diamond" && (
        <polygon points="16,8 18.2,11.5 16,15 13.8,11.5" fill="#ecfeff" opacity="0.95" />
      )}
    </svg>
  );
}

export default function DecoratedAvatar({
  src,
  alt,
  size = "md",
  rank,
  totalDonated = 0,
  points = 0,
  className = "",
}: DecoratedAvatarProps) {
  const [imgError, setImgError] = useState(false);
  const cleanSrc = src?.trim() || "";
  const label = (alt || "U").trim();
  const initial = label.charAt(0).toUpperCase() || "U";
  const cfg = SIZE_CONFIG[size];

  useEffect(() => {
    setImgError(false);
  }, [cleanSrc]);

  const donated = Number(totalDonated || 0);
  const isDiamondDonor = donated >= 500_000;
  const isGoldDonor = !isDiamondDonor && donated > 0;
  const isTop1 = rank === 1;
  const isTop2 = rank === 2;
  const isTop3 = rank === 3;
  const isHighRealm =
    !isDiamondDonor &&
    !isGoldDonor &&
    !isTop1 &&
    !isTop2 &&
    !isTop3 &&
    Number(points || 0) >= 3000;

  // Chọn dải màu gradient cho vòng quay chính
  let primaryConic = "";
  if (isDiamondDonor) {
    primaryConic =
      "conic-gradient(from 0deg, #06b6d4, #8b5cf6, #f59e0b, #ec4899, #22d3ee, #06b6d4)";
  } else if (isTop1 && isGoldDonor) {
    primaryConic =
      "conic-gradient(from 0deg, #fef08a, #f59e0b, #ef4444, #fbbf24, #fde047, #fef08a)";
  } else if (isTop1) {
    primaryConic =
      "conic-gradient(from 0deg, #fde047, #f97316, #dc2626, #f59e0b, #fef08a, #fde047)";
  } else if (isGoldDonor) {
    primaryConic =
      "conic-gradient(from 0deg, #fef08a, #fbbf24, #d97706, #fde68a, #b45309, #fef08a)";
  } else if (isTop2) {
    primaryConic =
      "conic-gradient(from 0deg, #f8fafc, #94a3b8, #cbd5e1, #475569, #ffffff, #f8fafc)";
  } else if (isTop3) {
    primaryConic =
      "conic-gradient(from 0deg, #fcd34d, #b45309, #78350f, #d97706, #fde68a, #fcd34d)";
  }

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${cfg.box} ${className}`}
    >
      {/* 1. Hào quang nền phát sáng (Aura Pulse) */}
      {(isDiamondDonor || isGoldDonor || isTop1 || isHighRealm) && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute ${cfg.auraPad} rounded-full blur-[5px] ark-aura-pulse ${
            isDiamondDonor
              ? "bg-gradient-to-tr from-cyan-400/55 via-violet-500/50 to-amber-400/55"
              : isTop1
              ? "bg-gradient-to-tr from-amber-400/60 via-orange-500/45 to-rose-500/50"
              : isGoldDonor
              ? "bg-amber-400/45 dark:bg-amber-400/35"
              : "bg-cyan-400/35 dark:bg-indigo-400/35"
          }`}
        />
      )}

      {/* 2. Vòng năng lượng thứ 2 xoay ngược chiều (Chỉ dành cho Đại Mạnh Thường Quân) */}
      {isDiamondDonor && (
        <svg
          viewBox="0 0 100 100"
          aria-hidden="true"
          className={`pointer-events-none absolute ${cfg.ringInnerPad} w-[calc(100%+10px)] h-[calc(100%+10px)] ark-spin-reverse`}
          style={{ width: "calc(100% + 10px)", height: "calc(100% + 10px)" }}
        >
          <defs>
            <linearGradient id="ark-rev-grad" x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#22d3ee" />
              <stop offset="50%" stopColor="#a855f7" />
              <stop offset="100%" stopColor="#fbbf24" />
            </linearGradient>
          </defs>
          <circle
            cx="50"
            cy="50"
            r="46"
            fill="none"
            stroke="url(#ark-rev-grad)"
            strokeWidth="2.5"
            strokeDasharray="16 8 4 8"
            strokeLinecap="round"
            opacity="0.9"
          />
        </svg>
      )}

      {/* 3. Vòng hào quang conic-gradient xoay 360 độ */}
      {primaryConic && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute ${cfg.ringPad} rounded-full ark-spin-slow`}
          style={{ background: primaryConic }}
        />
      )}

      {/* 4. Vòng khí tức nhẹ nhàng cho Cảnh giới cao (points >= 3000) */}
      {isHighRealm && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute ${cfg.ringPad} rounded-full bg-gradient-to-tr from-cyan-400 via-sky-500 to-indigo-500 opacity-85`}
        />
      )}

      {/* 5. Lớp lót nền tối/sáng tạo độ tách nét giữa vòng xoay và ảnh đại diện */}
      {(primaryConic || isHighRealm) && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-[1px] rounded-full bg-white dark:bg-slate-900"
        />
      )}

      {/* 6. Ảnh đại diện bên trong (CHỈ ảnh bên trong giữ rounded-full overflow-hidden) */}
      <div
        className={`relative z-10 w-full h-full rounded-full overflow-hidden ${
          !primaryConic && !isHighRealm
            ? "ring-1 ring-slate-200 dark:ring-slate-700"
            : ""
        }`}
      >
        {cleanSrc && !imgError ? (
          <img
            src={cleanSrc}
            alt={label}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div
            className={`w-full h-full bg-gradient-to-br from-cyan-500 to-indigo-600 text-white flex items-center justify-center ${cfg.text}`}
            aria-label={label}
          >
            {initial}
          </div>
        )}
      </div>

      {/* 7. Các hạt sao lấp lánh SVG (Mạnh Thường Quân & Đại Mạnh Thường Quân & Top 1) */}
      {(isDiamondDonor || isGoldDonor || isTop1) && (
        <>
          <SparkleSvg
            className={`pointer-events-none absolute -top-1 -left-1.5 z-20 ark-sparkle ark-sparkle-d1 ${cfg.starSize} ${
              isDiamondDonor ? "text-cyan-300 drop-shadow-[0_0_4px_#22d3ee]" : "text-amber-300 drop-shadow-[0_0_4px_#fbbf24]"
            }`}
          />
          <SparkleSvg
            className={`pointer-events-none absolute -bottom-1 -right-1.5 z-20 ark-sparkle ark-sparkle-d2 ${cfg.starSize} ${
              isDiamondDonor ? "text-fuchsia-300 drop-shadow-[0_0_4px_#e879f9]" : "text-yellow-200 drop-shadow-[0_0_4px_#f59e0b]"
            }`}
          />
          <SparkleSvg
            className={`pointer-events-none absolute top-1/4 -right-2 z-20 ark-sparkle ark-sparkle-d3 ${cfg.starSize} ${
              isDiamondDonor ? "text-amber-300 drop-shadow-[0_0_4px_#fbbf24]" : "text-amber-400 drop-shadow-[0_0_4px_#f59e0b]"
            }`}
          />
          <SparkleSvg
            className={`pointer-events-none absolute bottom-1/4 -left-2 z-20 ark-sparkle ark-sparkle-d4 ${cfg.starSize} ${
              isDiamondDonor ? "text-violet-300 drop-shadow-[0_0_4px_#a78bfa]" : "text-yellow-300 drop-shadow-[0_0_4px_#fde047]"
            }`}
          />
        </>
      )}

      {/* 8. Vương miện SVG trang trí đỉnh đầu hoặc góc trên */}
      {isDiamondDonor && (
        <CrownSvg
          variant="diamond"
          className={`absolute left-1/2 -translate-x-1/2 z-30 ${cfg.crownClass}`}
        />
      )}
      {!isDiamondDonor && isTop1 && (
        <CrownSvg
          variant="flame"
          className={`absolute left-1/2 -translate-x-1/2 z-30 ${cfg.crownClass}`}
        />
      )}
      {!isDiamondDonor && !isTop1 && isGoldDonor && (
        <CrownSvg
          variant="gold"
          className={`absolute z-30 rotate-12 ${cfg.cornerCrownClass}`}
        />
      )}
    </div>
  );
}
