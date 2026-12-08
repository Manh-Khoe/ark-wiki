"use client";

import React, { useEffect, useId, useState } from "react";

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
    frameScale: 0.72,
    ringPad: "-inset-[2.5px]",
    auraPad: "-inset-[5px]",
    orbitPad: "-inset-[5px]",
    crownClass: "w-5 h-3.5 -top-2.5",
    laurelClass: "w-10 h-4 -bottom-1.5",
    orbSize: "w-1.5 h-1.5",
    crystalSize: "w-2 h-2",
  },
  md: {
    box: "w-10 h-10",
    text: "text-sm font-bold",
    frameScale: 0.85,
    ringPad: "-inset-[3px]",
    auraPad: "-inset-[6px]",
    orbitPad: "-inset-[6px]",
    crownClass: "w-6 h-4 -top-3",
    laurelClass: "w-12 h-5 -bottom-2",
    orbSize: "w-2 h-2",
    crystalSize: "w-2.5 h-2.5",
  },
  lg: {
    box: "w-14 h-14",
    text: "text-base font-black",
    frameScale: 1,
    ringPad: "-inset-[4px]",
    auraPad: "-inset-[8px]",
    orbitPad: "-inset-[8px]",
    crownClass: "w-8 h-5 -top-3.5",
    laurelClass: "w-16 h-6 -bottom-2",
    orbSize: "w-2.5 h-2.5",
    crystalSize: "w-3 h-3",
  },
  xl: {
    box: "w-16 h-16 sm:w-20 sm:h-20",
    text: "text-xl sm:text-2xl font-black",
    frameScale: 1.15,
    ringPad: "-inset-[5px]",
    auraPad: "-inset-[10px]",
    orbitPad: "-inset-[10px]",
    crownClass: "w-9 h-6 -top-4",
    laurelClass: "w-20 h-7 -bottom-2.5",
    orbSize: "w-2.5 h-2.5",
    crystalSize: "w-3.5 h-3.5",
  },
} as const;

function CrystalSvg({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <polygon
        points="12,1 18,12 12,23 6,12"
        fill="currentColor"
        stroke="rgba(255,255,255,0.85)"
        strokeWidth="1.5"
      />
      <polygon points="12,5 15,12 12,19 9,12" fill="rgba(255,255,255,0.6)" />
    </svg>
  );
}

/**
 * Lớp Vương miện Phượng Hoàng / Bạch Kim / Đồng (theo rank 1, 2, 3)
 */
function RankCrownSvg({
  rank,
  uid,
  className,
}: {
  rank: 1 | 2 | 3;
  uid: string;
  className?: string;
}) {
  const gradId = `ark-rank-crown-${rank}-${uid}`;

  if (rank === 1) {
    return (
      <svg
        viewBox="0 0 40 26"
        fill="none"
        aria-hidden="true"
        className={`pointer-events-none ark-crown-float drop-shadow-[0_2px_7px_rgba(239,68,68,0.6)] ${className || ""}`}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="40" y2="26" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#fde047" />
            <stop offset="45%" stopColor="#f97316" />
            <stop offset="100%" stopColor="#dc2626" />
          </linearGradient>
        </defs>
        {/* Cánh Phượng Hoàng 2 bên */}
        <path
          d="M5 19C2 14 1 8 4 4C7 9 10 12 13 14M35 19C38 14 39 8 36 4C33 9 30 12 27 14"
          stroke={`url(#${gradId})`}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {/* Thân vương miện */}
        <path
          d="M7 21L5 9L13.5 14L20 3L26.5 14L35 9L33 21H7Z"
          fill={`url(#${gradId})`}
          stroke="#fffbeb"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <rect x="8" y="21.5" width="24" height="2.8" rx="1.4" fill="#b45309" stroke="#fde047" strokeWidth="0.7" />
        {/* Ngọc đỏ phát sáng chính giữa */}
        <polygon points="20,9 22.8,14 20,18.5 17.2,14" fill="#fef08a" stroke="#ef4444" strokeWidth="1" />
      </svg>
    );
  }

  if (rank === 2) {
    return (
      <svg
        viewBox="0 0 36 24"
        fill="none"
        aria-hidden="true"
        className={`pointer-events-none ark-crown-float drop-shadow-[0_2px_6px_rgba(56,189,248,0.55)] ${className || ""}`}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="36" y2="24" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#f8fafc" />
            <stop offset="50%" stopColor="#7dd3fc" />
            <stop offset="100%" stopColor="#64748b" />
          </linearGradient>
        </defs>
        <path
          d="M5 19L3 8L11.5 13L18 3L24.5 13L33 8L31 19H5Z"
          fill={`url(#${gradId})`}
          stroke="#e0f2fe"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <rect x="6" y="19.5" width="24" height="2.5" rx="1.2" fill="#475569" stroke="#bae6fd" strokeWidth="0.7" />
        <polygon points="18,9.5 20.4,13.5 18,17 15.6,13.5" fill="#e0f2fe" stroke="#0284c7" strokeWidth="0.9" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 36 24"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none ark-crown-float drop-shadow-[0_2px_6px_rgba(217,119,6,0.5)] ${className || ""}`}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="36" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="50%" stopColor="#d97706" />
          <stop offset="100%" stopColor="#78350f" />
        </linearGradient>
      </defs>
      <path
        d="M5 19L3 8L11.5 13L18 4L24.5 13L33 8L31 19H5Z"
        fill={`url(#${gradId})`}
        stroke="#fef3c7"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      <rect x="6" y="19.5" width="24" height="2.5" rx="1.2" fill="#78350f" stroke="#fcd34d" strokeWidth="0.7" />
      <circle cx="18" cy="13.5" r="2.2" fill="#fef3c7" stroke="#92400e" strokeWidth="0.8" />
    </svg>
  );
}

/**
 * Vòng nguyệt quế ôm nửa dưới viền avatar (Top 1 Hoàng Kim, Top 3 Đồng ấm)
 */
function RankLaurelSvg({
  rank,
  uid,
  className,
}: {
  rank: 1 | 3;
  uid: string;
  className?: string;
}) {
  const gradId = `ark-laurel-${rank}-${uid}`;
  const isGold = rank === 1;

  return (
    <svg
      viewBox="0 0 80 34"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none drop-shadow-[0_2px_4px_rgba(120,53,15,0.45)] ${className || ""}`}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="80" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={isGold ? "#fef08a" : "#fde68a"} />
          <stop offset="50%" stopColor={isGold ? "#f59e0b" : "#d97706"} />
          <stop offset="100%" stopColor={isGold ? "#b45309" : "#78350f"} />
        </linearGradient>
      </defs>
      {/* Nhánh trái */}
      <path
        d="M8 6C9 18 19 27 37 29"
        stroke={`url(#${gradId})`}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <ellipse cx="10" cy="11" rx="3.8" ry="1.9" transform="rotate(-35 10 11)" fill={`url(#${gradId})`} />
      <ellipse cx="15" cy="18" rx="4" ry="2" transform="rotate(-20 15 18)" fill={`url(#${gradId})`} />
      <ellipse cx="22" cy="24" rx="4.2" ry="2" transform="rotate(-8 22 24)" fill={`url(#${gradId})`} />
      <ellipse cx="31" cy="28" rx="4" ry="1.9" transform="rotate(6 31 28)" fill={`url(#${gradId})`} />

      {/* Nhánh phải */}
      <path
        d="M72 6C71 18 61 27 43 29"
        stroke={`url(#${gradId})`}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <ellipse cx="70" cy="11" rx="3.8" ry="1.9" transform="rotate(35 70 11)" fill={`url(#${gradId})`} />
      <ellipse cx="65" cy="18" rx="4" ry="2" transform="rotate(20 65 18)" fill={`url(#${gradId})`} />
      <ellipse cx="58" cy="24" rx="4.2" ry="2" transform="rotate(8 58 24)" fill={`url(#${gradId})`} />
      <ellipse cx="49" cy="28" rx="4" ry="1.9" transform="rotate(-6 49 28)" fill={`url(#${gradId})`} />
    </svg>
  );
}

/**
 * Huy hiệu Supporter lấp lánh dùng chung trên Leaderboard, Donate & Profile
 */
export function SupporterBadgePill({
  tier,
  label,
  compact = false,
}: {
  tier: "diamond" | "gold";
  label: string;
  compact?: boolean;
}) {
  return (
    <span
      className={`ark-card-shimmer inline-flex items-center gap-0.5 rounded font-bold border shrink-0 ${
        compact ? "px-1.5 py-0.2 text-[8.5px]" : "px-2 py-0.5 text-[10px]"
      } ${tier === "diamond" ? "ark-supporter-badge-diamond" : "ark-supporter-badge"}`}
    >
      <span>{tier === "diamond" ? "💎" : "🏅"}</span>
      <span>{label}</span>
    </span>
  );
}

/**
 * Lớp hạt bụi sao lơ lửng trong nền thẻ Top #1 & Top Donator
 */
export function CardStardust({ variant = "gold" }: { variant?: "gold" | "diamond" }) {
  const dotColor =
    variant === "diamond"
      ? "bg-cyan-400 shadow-[0_0_6px_rgba(34,211,238,0.9)]"
      : "bg-amber-400 shadow-[0_0_6px_rgba(245,158,11,0.9)]";

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden z-0">
      <span className={`ark-stardust ark-stardust-d1 absolute bottom-2 right-5 w-1.5 h-1.5 rounded-full ${dotColor}`} />
      <span className={`ark-stardust ark-stardust-d2 absolute bottom-4 right-11 w-1 h-1 rounded-full ${dotColor}`} />
      <span className={`ark-stardust ark-stardust-d3 absolute bottom-1 right-20 w-1.5 h-1.5 rounded-full ${dotColor}`} />
      <span className={`ark-stardust ark-stardust-d4 absolute bottom-5 left-8 w-1 h-1 rounded-full ${dotColor}`} />
      <span className={`ark-stardust ark-stardust-d5 absolute bottom-2 left-16 w-1.5 h-1.5 rounded-full ${dotColor}`} />
    </div>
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
  const uid = useId().replace(/:/g, "");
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
  const hasDonateFrame = isDiamondDonor || isGoldDonor;

  const validRank = rank === 1 || rank === 2 || rank === 3 ? rank : undefined;
  const isHighRealm = !hasDonateFrame && !validRank && Number(points || 0) >= 3000;

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${cfg.box} ${className}`}
    >
      {/* =====================================================================
          HÀO QUANG NỀN PHÁT SÁNG (AURA PULSE)
         ===================================================================== */}
      {(hasDonateFrame || validRank === 1 || isHighRealm) && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute ${cfg.auraPad} rounded-full blur-[5px] ark-aura-pulse ${
            isDiamondDonor
              ? "bg-gradient-to-tr from-violet-500/55 via-cyan-400/55 to-amber-400/55"
              : validRank === 1
              ? "bg-gradient-to-tr from-amber-500/60 via-orange-500/45 to-red-500/50"
              : isGoldDonor
              ? "bg-amber-400/45 dark:bg-amber-400/35"
              : "bg-teal-400/35 dark:bg-violet-400/35"
          }`}
        />
      )}

      {/* =====================================================================
          LỚP 1: KHUNG QUỸ ĐẠO (THEO totalDonated)
         ===================================================================== */}
      {isDiamondDonor && (
        <>
          {/* Vòng tinh vân 1 xoay thuận chiều */}
          <svg
            viewBox="0 0 100 100"
            aria-hidden="true"
            className={`pointer-events-none absolute ${cfg.ringPad} w-full h-full ark-orbit z-10`}
            style={{ width: "calc(100% + 10px)", height: "calc(100% + 10px)" }}
          >
            <defs>
              <linearGradient id={`neb1-${uid}`} x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#a855f7" />
                <stop offset="50%" stopColor="#22d3ee" />
                <stop offset="100%" stopColor="#fbbf24" />
              </linearGradient>
            </defs>
            {/* Viền tối tạo nét trên nền sáng Light Mode */}
            <circle cx="50" cy="50" r="46" fill="none" stroke="rgba(15,23,42,0.22)" strokeWidth="4" />
            <circle
              cx="50"
              cy="50"
              r="46"
              fill="none"
              stroke={`url(#neb1-${uid})`}
              strokeWidth="2.8"
              strokeDasharray="48 12 18 10"
              strokeLinecap="round"
            />
            {/* Sao băng quét ngang trên quỹ đạo */}
            <path
              d="M50 4 A46 46 0 0 1 76 12"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <circle cx="76" cy="12" r="2.6" fill="#ecfeff" />
          </svg>

          {/* Vòng tinh vân 2 xoay ngược chiều */}
          <svg
            viewBox="0 0 100 100"
            aria-hidden="true"
            className={`pointer-events-none absolute ${cfg.orbitPad} w-full h-full ark-orbit-reverse z-10`}
            style={{ width: "calc(100% + 14px)", height: "calc(100% + 14px)" }}
          >
            <defs>
              <linearGradient id={`neb2-${uid}`} x1="100" y1="0" x2="0" y2="100" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#22d3ee" />
                <stop offset="50%" stopColor="#c084fc" />
                <stop offset="100%" stopColor="#f59e0b" />
              </linearGradient>
            </defs>
            <circle
              cx="50"
              cy="50"
              r="47"
              fill="none"
              stroke={`url(#neb2-${uid})`}
              strokeWidth="1.8"
              strokeDasharray="10 8 4 8"
              strokeLinecap="round"
              opacity="0.9"
            />
          </svg>

          {/* 4 tinh thể pha lê 4 góc */}
          <CrystalSvg className={`pointer-events-none absolute -top-1 -left-1 z-20 text-cyan-400 ark-sparkle ark-sparkle-d1 ${cfg.crystalSize}`} />
          <CrystalSvg className={`pointer-events-none absolute -top-1 -right-1 z-20 text-purple-400 ark-sparkle ark-sparkle-d2 ${cfg.crystalSize}`} />
          <CrystalSvg className={`pointer-events-none absolute -bottom-1 -left-1 z-20 text-amber-400 ark-sparkle ark-sparkle-d3 ${cfg.crystalSize}`} />
          <CrystalSvg className={`pointer-events-none absolute -bottom-1 -right-1 z-20 text-cyan-300 ark-sparkle ark-sparkle-d4 ${cfg.crystalSize}`} />
        </>
      )}

      {isGoldDonor && (
        <>
          {/* Vòng khắc họa văn Nhật Luân vàng kim (có viền tối nhẹ để sắc nét trên nền trắng) */}
          <svg
            viewBox="0 0 100 100"
            aria-hidden="true"
            className="pointer-events-none absolute z-10 ark-spin-slow"
            style={{ width: "calc(100% + 9px)", height: "calc(100% + 9px)" }}
          >
            <defs>
              <linearGradient id={`sun-${uid}`} x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#b45309" />
                <stop offset="35%" stopColor="#fbbf24" />
                <stop offset="65%" stopColor="#fef08a" />
                <stop offset="100%" stopColor="#d97706" />
              </linearGradient>
            </defs>
            <circle cx="50" cy="50" r="46" fill="none" stroke="rgba(120,53,15,0.35)" strokeWidth="4.2" />
            <circle cx="50" cy="50" r="46" fill="none" stroke={`url(#sun-${uid})`} strokeWidth="2.8" />
            <circle
              cx="50"
              cy="50"
              r="42.5"
              fill="none"
              stroke="#92400e"
              strokeWidth="1.2"
              strokeDasharray="6 4"
              opacity="0.7"
            />
          </svg>

          {/* 2 hạt tinh tú phát sáng bay xoay tròn theo quỹ đạo quanh viền */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute z-20 ark-orbit"
            style={{ width: "calc(100% + 12px)", height: "calc(100% + 12px)" }}
          >
            <span
              className={`absolute -top-0.5 left-1/2 -translate-x-1/2 rounded-full bg-amber-300 border border-amber-700/60 shadow-[0_0_8px_#f59e0b] ${cfg.orbSize}`}
            />
            <span
              className={`absolute -bottom-0.5 left-1/2 -translate-x-1/2 rounded-full bg-yellow-200 border border-amber-700/60 shadow-[0_0_8px_#fbbf24] ${cfg.orbSize}`}
            />
          </div>
        </>
      )}

      {/* =====================================================================
          VÒNG RANK (KHI CHƯA CÓ KHUNG QUỸ ĐẠO DONATE HOẶC BỔ TRỢ)
         ===================================================================== */}
      {!hasDonateFrame && validRank === 1 && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute ${cfg.ringPad} rounded-full ark-spin-slow z-10`}
          style={{
            background:
              "conic-gradient(from 0deg, #fde047, #f97316, #dc2626, #f59e0b, #fef08a, #fde047)",
          }}
        />
      )}

      {validRank === 2 && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute ${hasDonateFrame ? "-inset-[1.5px] opacity-85" : cfg.ringPad} rounded-full ark-spin-slow z-10`}
          style={{
            background:
              "conic-gradient(from 0deg, #f8fafc, #38bdf8, #94a3b8, #e0f2fe, #475569, #f8fafc)",
          }}
        />
      )}

      {!hasDonateFrame && validRank === 3 && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute ${cfg.ringPad} rounded-full ark-spin-slow z-10`}
          style={{
            background:
              "conic-gradient(from 0deg, #fde68a, #d97706, #78350f, #b45309, #fcd34d, #fde68a)",
          }}
        />
      )}

      {/* Cảnh giới cao >= 3000 khi không có Rank Top 3 hay Donate */}
      {isHighRealm && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute ${cfg.ringPad} rounded-full bg-gradient-to-tr from-teal-400 via-cyan-500 to-violet-500 opacity-90 z-10`}
        />
      )}

      {/* Viền lót tách nét giữa vòng hào quang và ảnh */}
      {(hasDonateFrame || validRank || isHighRealm) && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-[1px] rounded-full bg-white dark:bg-slate-900 z-10"
        />
      )}

      {/* =====================================================================
          ẢNH ĐẠI DIỆN BÊN TRONG (DUY NHẤT GIỮ rounded-full overflow-hidden)
         ===================================================================== */}
      <div
        className={`relative z-20 w-full h-full rounded-full overflow-hidden ${
          !hasDonateFrame && !validRank && !isHighRealm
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

      {/* =====================================================================
          LỚP 2: VƯƠNG MIỆN & NGUYỆT QUẾ (THEO rank: 1, 2, 3)
         ===================================================================== */}
      {validRank && (
        <RankCrownSvg
          rank={validRank}
          uid={uid}
          className={`absolute left-1/2 -translate-x-1/2 z-30 ${cfg.crownClass}`}
        />
      )}

      {(validRank === 1 || validRank === 3) && (
        <RankLaurelSvg
          rank={validRank}
          uid={uid}
          className={`absolute left-1/2 -translate-x-1/2 z-30 ${cfg.laurelClass}`}
        />
      )}
    </div>
  );
}
