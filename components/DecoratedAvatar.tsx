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
    ringPad: "-inset-[2.5px]",
    auraPad: "-inset-[5px]",
    crownClass: "w-5 h-3.5 -top-[6px]",
    cornerCrownWrap: "w-4 h-4 -bottom-1 -right-1",
    orbSize: "w-1.5 h-1.5",
    crystalSize: "w-2 h-2",
  },
  md: {
    box: "w-10 h-10",
    text: "text-sm font-bold",
    ringPad: "-inset-[3px]",
    auraPad: "-inset-[6px]",
    crownClass: "w-6 h-4 -top-[6px]",
    cornerCrownWrap: "w-4.5 h-4.5 -bottom-1 -right-1",
    orbSize: "w-2 h-2",
    crystalSize: "w-2.5 h-2.5",
  },
  lg: {
    box: "w-14 h-14",
    text: "text-base font-black",
    ringPad: "-inset-[4px]",
    auraPad: "-inset-[8px]",
    crownClass: "w-9 h-6 -top-[10px]",
    cornerCrownWrap: "w-5.5 h-5.5 -bottom-1 -right-1",
    orbSize: "w-2.5 h-2.5",
    crystalSize: "w-3 h-3",
  },
  xl: {
    box: "w-16 h-16 sm:w-20 sm:h-20",
    text: "text-xl sm:text-2xl font-black",
    ringPad: "-inset-[5px]",
    auraPad: "-inset-[10px]",
    crownClass: "w-11 h-7 -top-[10px]",
    cornerCrownWrap: "w-6 h-6 -bottom-1 -right-1",
    orbSize: "w-2.5 h-2.5",
    crystalSize: "w-3.5 h-3.5",
  },
} as const;

const LEAF_PATH = "M0,0 C4,-5 4,-12 0,-16 C-4,-12 -4,-5 0,0 Z";

// Tọa độ chính xác trên cung tròn nửa dưới bên trái (góc 15° -> 75°, tâm 60,60, R=49)
const LEFT_LAUREL_LEAVES = [
  // Ngoài cánh
  { x: 44.86, y: 106.6, rot: -34, scale: 0.92 }, // 18°
  { x: 34.76, y: 102.0, rot: -47, scale: 1.0 },  // 31°
  { x: 25.96, y: 95.25, rot: -60, scale: 1.02 }, // 44°
  { x: 18.9, y: 86.69, rot: -73, scale: 0.96 },  // 57°
  { x: 13.96, y: 76.76, rot: -86, scale: 0.88 }, // 70°
  // Trong ôm sát viền avatar
  { x: 39.26, y: 104.4, rot: -16, scale: 0.76 }, // 25° inner
  { x: 29.88, y: 98.58, rot: -28, scale: 0.8 },  // 38° inner
  { x: 22.02, y: 90.85, rot: -40, scale: 0.78 }, // 51° inner
  { x: 16.05, y: 81.61, rot: -52, scale: 0.72 }, // 64° inner
];

function CrystalStarSvg({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M12 1.5 C13.2 8.2 15.8 10.8 22.5 12 C15.8 13.2 13.2 15.8 12 22.5 C10.8 15.8 8.2 13.2 1.5 12 C8.2 10.8 10.8 8.2 12 1.5 Z"
        fill="currentColor"
        stroke="rgba(255,255,255,0.85)"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Vương miện 3 đỉnh uốn cong ôm khít mép trên avatar (dùng đường cong Bézier mượt)
 */
function TopRankCrownSvg({
  rank,
  uid,
  className,
}: {
  rank: 1 | 2 | 3;
  uid: string;
  className?: string;
}) {
  const gradId = `ark-crown-3peak-${rank}-${uid}`;
  const stops =
    rank === 1
      ? ["#fde047", "#f59e0b", "#b45309"]
      : rank === 2
      ? ["#f8fafc", "#7dd3fc", "#0284c7"]
      : ["#fed7aa", "#d97706", "#78350f"];
  const gemColor =
    rank === 1 ? "#ef4444" : rank === 2 ? "#0ea5e9" : "#fbbf24";
  const strokeRim =
    rank === 1 ? "#fffbeb" : rank === 2 ? "#e0f2fe" : "#fef3c7";

  return (
    <svg
      viewBox="0 0 48 30"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none ark-crown-float ${className || ""}`}
      style={{ filter: "drop-shadow(0 2px 3px rgba(0,0,0,0.45))" }}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="48" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={stops[0]} />
          <stop offset="50%" stopColor={stops[1]} />
          <stop offset="100%" stopColor={stops[2]} />
        </linearGradient>
      </defs>

      {/* Thân vương miện 3 chóp bo tròn + đáy uốn cong ôm mép trên hình tròn */}
      <path
        d="M8 24.5 C6.5 19 6 14 7.5 11.5 C9 9.5 11.5 12 14.5 15.5 C16.5 17.8 18.2 15.5 20.5 9.5 C21.8 6 26.2 6 27.5 9.5 C29.8 15.5 31.5 17.8 33.5 15.5 C36.5 12 39 9.5 40.5 11.5 C42 14 41.5 19 40 24.5 Q24 19.2 8 24.5 Z"
        fill={`url(#${gradId})`}
        stroke={strokeRim}
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Viền đế cong nổi khối */}
      <path
        d="M7.8 24.5 Q24 19.2 40.2 24.5 Q40.6 26.5 39.2 27.2 Q24 22.2 8.8 27.2 Q7.4 26.5 7.8 24.5 Z"
        fill={`url(#${gradId})`}
        stroke={strokeRim}
        strokeWidth="0.9"
      />

      {/* 3 hạt ngọc sáng trên 3 chóp bo tròn */}
      <circle cx="8.5" cy="10.2" r="2.1" fill={gemColor} stroke="#ffffff" strokeWidth="0.8" />
      <circle cx="24" cy="5.8" r="2.8" fill={gemColor} stroke="#ffffff" strokeWidth="1" />
      <circle cx="39.5" cy="10.2" r="2.1" fill={gemColor} stroke="#ffffff" strokeWidth="0.8" />

      {/* Điểm sáng phản chiếu trên ngọc giữa */}
      <circle cx="23.2" cy="5" r="0.8" fill="#ffffff" opacity="0.9" />
    </svg>
  );
}

/**
 * Vòng Nguyệt Quế Đối Xứng Tuyệt Đối (viewBox="0 0 120 120", hoàn toàn dùng đường cong Bézier)
 */
function SymmetricalLaurelSvg({
  rank,
  uid,
}: {
  rank: 1 | 2 | 3;
  uid: string;
}) {
  const gradId = `ark-laurel-sym-${rank}-${uid}`;
  const jewelGradId = `ark-laurel-gem-${rank}-${uid}`;
  const stops =
    rank === 1
      ? ["#fde047", "#f59e0b", "#b45309"]
      : rank === 2
      ? ["#f8fafc", "#7dd3fc", "#0284c7"]
      : ["#fed7aa", "#d97706", "#78350f"];

  const jewelStops =
    rank === 1
      ? ["#fda4af", "#ef4444", "#991b1b"]
      : rank === 2
      ? ["#bae6fd", "#0ea5e9", "#0369a1"]
      : ["#fde68a", "#d97706", "#78350f"];

  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden="true"
      className="pointer-events-none absolute z-30"
      style={{
        width: "132%",
        height: "132%",
        filter: "drop-shadow(0 1px 2px rgba(0,0,0,0.45))",
      }}
    >
      <defs>
        <linearGradient id={gradId} x1="15" y1="70" x2="105" y2="112" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={stops[0]} />
          <stop offset="50%" stopColor={stops[1]} />
          <stop offset="100%" stopColor={stops[2]} />
        </linearGradient>
        <radialGradient id={jewelGradId} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor={jewelStops[0]} />
          <stop offset="55%" stopColor={jewelStops[1]} />
          <stop offset="100%" stopColor={jewelStops[2]} />
        </radialGradient>
      </defs>

      {/* Nhánh trái (15° đến 75° ôm khít nửa dưới viền tròn) */}
      <g>
        <path
          d="M 59 109.5 A 49.5 49.5 0 0 1 12.2 72.8"
          stroke={`url(#${gradId})`}
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        {LEFT_LAUREL_LEAVES.map((leaf, i) => (
          <path
            key={i}
            d={LEAF_PATH}
            fill={`url(#${gradId})`}
            stroke="rgba(255,255,255,0.45)"
            strokeWidth="0.45"
            transform={`translate(${leaf.x}, ${leaf.y}) rotate(${leaf.rot}) scale(${leaf.scale})`}
          />
        ))}
      </g>

      {/* Nhân bản đối xứng 100% sang nhánh phải */}
      <g transform="translate(120, 0) scale(-1, 1)">
        <path
          d="M 59 109.5 A 49.5 49.5 0 0 1 12.2 72.8"
          stroke={`url(#${gradId})`}
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        {LEFT_LAUREL_LEAVES.map((leaf, i) => (
          <path
            key={i}
            d={LEAF_PATH}
            fill={`url(#${gradId})`}
            stroke="rgba(255,255,255,0.45)"
            strokeWidth="0.45"
            transform={`translate(${leaf.x}, ${leaf.y}) rotate(${leaf.rot}) scale(${leaf.scale})`}
          />
        ))}
      </g>

      {/* Ngọc đính điểm giao hai nhánh đáy (Ruby cho #1, Sapphire cho #2, Hổ phách đồng cho #3) */}
      <circle
        cx="60"
        cy="109.5"
        r={rank === 1 ? 4.2 : 3.6}
        fill={`url(#${jewelGradId})`}
        stroke="#ffffff"
        strokeWidth="0.9"
      />
      <circle cx="58.7" cy="108.2" r="1" fill="#ffffff" opacity="0.85" />
    </svg>
  );
}

/**
 * Huy hiệu vương miện nhỏ ở góc dưới phải chỉ hiện khi ngoài Top 3 (!rank || rank > 3) và có donate
 */
function SupporterCornerCrownBadge({
  isDiamond,
  uid,
  className,
}: {
  isDiamond: boolean;
  uid: string;
  className?: string;
}) {
  const gradId = `ark-sup-crown-${uid}`;
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute z-30 rounded-full flex items-center justify-center shadow-sm border ${
        isDiamond
          ? "bg-slate-900 border-cyan-400"
          : "bg-amber-950 border-amber-300"
      } ${className || ""}`}
    >
      <svg viewBox="0 0 24 18" fill="none" className="w-[74%] h-[74%]">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="24" y2="18" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={isDiamond ? "#38bdf8" : "#fef08a"} />
            <stop offset="50%" stopColor={isDiamond ? "#c084fc" : "#fbbf24"} />
            <stop offset="100%" stopColor={isDiamond ? "#22d3ee" : "#d97706"} />
          </linearGradient>
        </defs>
        <path
          d="M3 14 C2.5 11 2.5 8 3.5 6.8 C4.5 5.6 6.2 7.2 8 9.2 C9.2 10.5 10.2 8.2 11.4 4.8 C11.8 3.8 12.2 3.8 12.6 4.8 C13.8 8.2 14.8 10.5 16 9.2 C17.8 7.2 19.5 5.6 20.5 6.8 C21.5 8 21.5 11 21 14 Q12 11.5 3 14 Z"
          fill={`url(#${gradId})`}
        />
        <circle cx="12" cy="4" r="1.4" fill="#ffffff" />
      </svg>
    </div>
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

  // Khi kết hợp cùng Rank Top 1–3, nới rộng nhẹ vòng quỹ đạo để bao bọc gọn bên ngoài vòng nguyệt quế
  const outerRingSize = validRank ? "calc(100% + 16px)" : "calc(100% + 10px)";
  const outerOrbitSize = validRank ? "calc(100% + 20px)" : "calc(100% + 14px)";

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
            className="pointer-events-none absolute ark-orbit z-10"
            style={{ width: outerRingSize, height: outerRingSize }}
          >
            <defs>
              <linearGradient id={`neb1-${uid}`} x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#a855f7" />
                <stop offset="50%" stopColor="#22d3ee" />
                <stop offset="100%" stopColor="#fbbf24" />
              </linearGradient>
            </defs>
            <circle cx="50" cy="50" r="46" fill="none" stroke="rgba(15,23,42,0.25)" strokeWidth="4" />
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
            className="pointer-events-none absolute ark-orbit-reverse z-10"
            style={{ width: outerOrbitSize, height: outerOrbitSize }}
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
          <CrystalStarSvg className={`pointer-events-none absolute -top-1 -left-1 z-20 text-cyan-400 ark-sparkle ark-sparkle-d1 ${cfg.crystalSize}`} />
          <CrystalStarSvg className={`pointer-events-none absolute -top-1 -right-1 z-20 text-purple-400 ark-sparkle ark-sparkle-d2 ${cfg.crystalSize}`} />
          <CrystalStarSvg className={`pointer-events-none absolute -bottom-1 -left-1 z-20 text-amber-400 ark-sparkle ark-sparkle-d3 ${cfg.crystalSize}`} />
          <CrystalStarSvg className={`pointer-events-none absolute -bottom-1 -right-1 z-20 text-cyan-300 ark-sparkle ark-sparkle-d4 ${cfg.crystalSize}`} />
        </>
      )}

      {isGoldDonor && (
        <>
          {/* Vòng Nhật Luân vàng kim sắc nét (bao quanh ngoài vòng nguyệt quế nếu có Rank) */}
          <svg
            viewBox="0 0 100 100"
            aria-hidden="true"
            className="pointer-events-none absolute z-10 ark-spin-slow"
            style={{ width: outerRingSize, height: outerRingSize }}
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

          {/* 2 hạt tinh tú phát sáng bay xoay tròn theo quỹ đạo */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute z-20 ark-orbit"
            style={{ width: outerOrbitSize, height: outerOrbitSize }}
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
          VÒNG RANK PHỤ TRỢ (KHI CHƯA CÓ KHUNG QUỸ ĐẠO DONATE)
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

      {!hasDonateFrame && validRank === 2 && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute ${cfg.ringPad} rounded-full ark-spin-slow z-10`}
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
          LỚP 2: VƯƠNG MIỆN 3 ĐỈNH & NGUYỆT QUẾ ĐỐI XỨNG (rank 1, 2, 3)
         ===================================================================== */}
      {validRank && (
        <>
          <TopRankCrownSvg
            rank={validRank}
            uid={uid}
            className={`absolute left-1/2 -translate-x-1/2 z-30 ${cfg.crownClass}`}
          />
          <SymmetricalLaurelSvg rank={validRank} uid={uid} />
        </>
      )}

      {/* Chỉ hiển thị huy hiệu vương miện nhỏ ở góc dưới phải của Mạnh Thường Quân khi KHÔNG thuộc Top 1–3 */}
      {!validRank && hasDonateFrame && (
        <SupporterCornerCrownBadge
          isDiamond={isDiamondDonor}
          uid={uid}
          className={cfg.cornerCrownWrap}
        />
      )}
    </div>
  );
}
