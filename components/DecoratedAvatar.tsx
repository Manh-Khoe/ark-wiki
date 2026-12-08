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
  },
  md: {
    box: "w-10 h-10",
    text: "text-sm font-bold",
    ringPad: "-inset-[3px]",
    auraPad: "-inset-[6px]",
    crownClass: "w-7 h-4.5 -top-[8px]",
    cornerCrownWrap: "w-4.5 h-4.5 -bottom-1 -right-1",
  },
  lg: {
    box: "w-16 h-16 sm:w-20 sm:h-20",
    text: "text-lg sm:text-xl font-black",
    ringPad: "-inset-[5px]",
    auraPad: "-inset-[10px]",
    crownClass: "w-12 h-7.5 -top-[14px]",
    cornerCrownWrap: "w-6 h-6 -bottom-1 -right-1",
  },
  xl: {
    box: "w-20 h-20 sm:w-24 sm:h-24",
    text: "text-2xl sm:text-3xl font-black",
    ringPad: "-inset-[6px]",
    auraPad: "-inset-[12px]",
    crownClass: "w-14 h-9 -top-[17px]",
    cornerCrownWrap: "w-7 h-7 -bottom-1 -right-1",
  },
} as const;

const LEAF_BACK_PATH = "M0,0 C5.5,-6 5.5,-14 0,-18.5 C-5.5,-14 -5.5,-6 0,0 Z";
const LEAF_FRONT_PATH = "M0,0 C4.6,-5 4.6,-12.5 0,-16.5 C-4.6,-12.5 -4.6,-5 0,0 Z";

// 11 cặp lá nguyệt quế dọc cung tròn nửa trái từ đáy (14°) vươn lên chạm vương miện (144°), ôm trọn ~85% chu vi
const GRAND_LAUREL_LEFT = [
  { x: 48.92, y: 104.44, rotOut: -32, rotIn: -8, scale: 0.92 },  // 14°
  { x: 39.21, y: 100.81, rotOut: -45, rotIn: -20, scale: 1.0 },  // 27°
  { x: 30.56, y: 95.08, rotOut: -58, rotIn: -33, scale: 1.04 },  // 40°
  { x: 23.42, y: 87.56, rotOut: -71, rotIn: -46, scale: 1.06 },  // 53°
  { x: 18.16, y: 78.63, rotOut: -84, rotIn: -59, scale: 1.04 },  // 66°
  { x: 15.04, y: 68.74, rotOut: -97, rotIn: -72, scale: 1.02 },  // 79°
  { x: 14.23, y: 58.4, rotOut: -110, rotIn: -85, scale: 0.98 },  // 92°
  { x: 15.76, y: 48.15, rotOut: -123, rotIn: -98, scale: 0.94 }, // 105°
  { x: 19.56, y: 38.5, rotOut: -136, rotIn: -111, scale: 0.88 }, // 118°
  { x: 25.43, y: 29.95, rotOut: -149, rotIn: -124, scale: 0.8 }, // 131°
  { x: 33.08, y: 22.95, rotOut: -162, rotIn: -137, scale: 0.72 }, // 144° (tiếp nối vào vương miện)
];

/**
 * Vương miện Vô Địch 3 Đỉnh uốn cong nối liền hai nhánh nguyệt quế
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
  const gradId = `ark-grand-crown-${rank}-${uid}`;
  const darkGradId = `ark-grand-crown-shade-${rank}-${uid}`;
  const stops =
    rank === 1
      ? ["#fef08a", "#f59e0b", "#b45309"]
      : rank === 2
      ? ["#ffffff", "#7dd3fc", "#0284c7"]
      : ["#ffedd5", "#ea580c", "#78350f"];
  const darkStops =
    rank === 1
      ? ["#b45309", "#78350f"]
      : rank === 2
      ? ["#64748b", "#0f172a"]
      : ["#9a3412", "#431407"];
  const gemColor =
    rank === 1 ? "#ef4444" : rank === 2 ? "#0284c7" : "#f59e0b";
  const strokeRim =
    rank === 1 ? "#fffbeb" : rank === 2 ? "#e0f2fe" : "#fef3c7";

  return (
    <svg
      viewBox="0 0 56 34"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none ark-crown-float ${className || ""}`}
      style={{ filter: "drop-shadow(0 2px 5px rgba(0,0,0,0.48))" }}
    >
      <defs>
        <linearGradient id={gradId} x1="4" y1="2" x2="52" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={stops[0]} />
          <stop offset="50%" stopColor={stops[1]} />
          <stop offset="100%" stopColor={stops[2]} />
        </linearGradient>
        <linearGradient id={darkGradId} x1="4" y1="10" x2="52" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={darkStops[0]} />
          <stop offset="100%" stopColor={darkStops[1]} />
        </linearGradient>
      </defs>

      {/* Lớp nền tạo chiều sâu 3D phía sau vương miện */}
      <path
        d="M8 27 C6.5 21.5 6 15 8.5 12 C11 9.5 14 13 17.5 17 C19.8 19.5 22 16 24.5 8.5 C26 4.2 30 4.2 31.5 8.5 C34 16 36.2 19.5 38.5 17 C42 13 45 9.5 47.5 12 C50 15 49.5 21.5 48 27 Q28 21.2 8 27 Z"
        fill={`url(#${darkGradId})`}
        transform="translate(0, 1.2)"
        opacity="0.7"
      />

      {/* Thân vương miện 3 chóp bo tròn + đáy cong ôm viền */}
      <path
        d="M8.5 26.8 C7 21.2 6.6 15.2 9 12.4 C11.2 10 14.2 13.4 17.8 17.2 C20 19.6 22.2 16.2 24.6 8.8 C26 4.6 30 4.6 31.4 8.8 C33.8 16.2 36 19.6 38.2 17.2 C41.8 13.4 44.8 10 47 12.4 C49.4 15.2 49 21.2 47.5 26.8 Q28 21 8.5 26.8 Z"
        fill={`url(#${gradId})`}
        stroke={strokeRim}
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Đai chân vương miện uốn cong nối vào 2 đầu vòng nguyệt quế */}
      <path
        d="M7.5 27 Q28 21 48.5 27 Q49 29.4 47.2 30.2 Q28 24.4 8.8 30.2 Q7 29.4 7.5 27 Z"
        fill={`url(#${gradId})`}
        stroke={strokeRim}
        strokeWidth="0.95"
      />

      {/* 3 hạt ngọc sáng trên 3 chóp & 1 ngọc giữa đai */}
      <circle cx="9.2" cy="11.2" r="2.3" fill={gemColor} stroke="#ffffff" strokeWidth="0.9" />
      <circle cx="28" cy="5.8" r="3.2" fill={gemColor} stroke="#ffffff" strokeWidth="1.1" />
      <circle cx="46.8" cy="11.2" r="2.3" fill={gemColor} stroke="#ffffff" strokeWidth="0.9" />
      <circle cx="28" cy="24.2" r="2.1" fill={gemColor} stroke="#ffffff" strokeWidth="0.7" />
      <circle cx="27" cy="4.9" r="0.9" fill="#ffffff" opacity="0.95" />
    </svg>
  );
}

/**
 * Vòng Nguyệt Quế Khổng Lồ 2 Lớp Đắp Nổi (145% khung avatar, ôm trọn ~85% chu vi)
 */
function GrandLaurelSvg({
  rank,
  uid,
}: {
  rank: 1 | 2 | 3;
  uid: string;
}) {
  const frontGradId = `ark-grand-laurel-front-${rank}-${uid}`;
  const backGradId = `ark-grand-laurel-back-${rank}-${uid}`;
  const jewelGradId = `ark-grand-laurel-gem-${rank}-${uid}`;

  const frontStops =
    rank === 1
      ? ["#fef08a", "#f59e0b", "#d97706"]
      : rank === 2
      ? ["#ffffff", "#bae6fd", "#38bdf8"]
      : ["#ffedd5", "#fb923c", "#b45309"];

  const backStops =
    rank === 1
      ? ["#92400e", "#78350f", "#451a03"]
      : rank === 2
      ? ["#475569", "#334155", "#0f172a"]
      : ["#78350f", "#431407", "#270e04"];

  const jewelStops =
    rank === 1
      ? ["#fecdd3", "#ef4444", "#991b1b"]
      : rank === 2
      ? ["#e0f2fe", "#0284c7", "#075985"]
      : ["#fde68a", "#d97706", "#78350f"];

  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden="true"
      className="pointer-events-none absolute z-30"
      style={{
        width: "145%",
        height: "145%",
        filter: "drop-shadow(0 2px 3px rgba(0,0,0,0.45))",
      }}
    >
      <defs>
        <linearGradient id={frontGradId} x1="14" y1="22" x2="106" y2="110" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={frontStops[0]} />
          <stop offset="50%" stopColor={frontStops[1]} />
          <stop offset="100%" stopColor={frontStops[2]} />
        </linearGradient>
        <linearGradient id={backGradId} x1="14" y1="22" x2="106" y2="110" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={backStops[0]} />
          <stop offset="50%" stopColor={backStops[1]} />
          <stop offset="100%" stopColor={backStops[2]} />
        </linearGradient>
        <radialGradient id={jewelGradId} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor={jewelStops[0]} />
          <stop offset="55%" stopColor={jewelStops[1]} />
          <stop offset="100%" stopColor={jewelStops[2]} />
        </radialGradient>
      </defs>

      {/* LỚP NỀN (NHÁNH TRÁI) TẠO BÓNG KHỐI DÀY DẶN */}
      <g>
        {GRAND_LAUREL_LEFT.map((leaf, i) => (
          <path
            key={`b-out-${i}`}
            d={LEAF_BACK_PATH}
            fill={`url(#${backGradId})`}
            transform={`translate(${leaf.x}, ${leaf.y}) rotate(${leaf.rotOut}) scale(${leaf.scale * 1.12})`}
          />
        ))}
        {GRAND_LAUREL_LEFT.slice(0, 9).map((leaf, i) => (
          <path
            key={`b-in-${i}`}
            d={LEAF_BACK_PATH}
            fill={`url(#${backGradId})`}
            transform={`translate(${leaf.x}, ${leaf.y}) rotate(${leaf.rotIn}) scale(${leaf.scale * 0.94})`}
          />
        ))}
      </g>

      {/* LỚP NỀN ĐỐI XỨNG NHÁNH PHẢI */}
      <g transform="translate(120, 0) scale(-1, 1)">
        {GRAND_LAUREL_LEFT.map((leaf, i) => (
          <path
            key={`br-out-${i}`}
            d={LEAF_BACK_PATH}
            fill={`url(#${backGradId})`}
            transform={`translate(${leaf.x}, ${leaf.y}) rotate(${leaf.rotOut}) scale(${leaf.scale * 1.12})`}
          />
        ))}
        {GRAND_LAUREL_LEFT.slice(0, 9).map((leaf, i) => (
          <path
            key={`br-in-${i}`}
            d={LEAF_BACK_PATH}
            fill={`url(#${backGradId})`}
            transform={`translate(${leaf.x}, ${leaf.y}) rotate(${leaf.rotIn}) scale(${leaf.scale * 0.94})`}
          />
        ))}
      </g>

      {/* LỚP CHÍNH ÁNH KIM SÁNG (NHÁNH TRÁI) */}
      <g>
        <path
          d="M 59 106.5 A 46.5 46.5 0 0 1 32.6 22.4"
          stroke={`url(#${frontGradId})`}
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        {GRAND_LAUREL_LEFT.map((leaf, i) => (
          <path
            key={`f-out-${i}`}
            d={LEAF_FRONT_PATH}
            fill={`url(#${frontGradId})`}
            stroke="rgba(255,255,255,0.45)"
            strokeWidth="0.4"
            transform={`translate(${leaf.x}, ${leaf.y}) rotate(${leaf.rotOut}) scale(${leaf.scale})`}
          />
        ))}
        {GRAND_LAUREL_LEFT.slice(0, 9).map((leaf, i) => (
          <path
            key={`f-in-${i}`}
            d={LEAF_FRONT_PATH}
            fill={`url(#${frontGradId})`}
            stroke="rgba(255,255,255,0.4)"
            strokeWidth="0.4"
            transform={`translate(${leaf.x}, ${leaf.y}) rotate(${leaf.rotIn}) scale(${leaf.scale * 0.82})`}
          />
        ))}
      </g>

      {/* LỚP CHÍNH ÁNH KIM SÁNG (ĐỐI XỨNG NHÁNH PHẢI) */}
      <g transform="translate(120, 0) scale(-1, 1)">
        <path
          d="M 59 106.5 A 46.5 46.5 0 0 1 32.6 22.4"
          stroke={`url(#${frontGradId})`}
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        {GRAND_LAUREL_LEFT.map((leaf, i) => (
          <path
            key={`fr-out-${i}`}
            d={LEAF_FRONT_PATH}
            fill={`url(#${frontGradId})`}
            stroke="rgba(255,255,255,0.45)"
            strokeWidth="0.4"
            transform={`translate(${leaf.x}, ${leaf.y}) rotate(${leaf.rotOut}) scale(${leaf.scale})`}
          />
        ))}
        {GRAND_LAUREL_LEFT.slice(0, 9).map((leaf, i) => (
          <path
            key={`fr-in-${i}`}
            d={LEAF_FRONT_PATH}
            fill={`url(#${frontGradId})`}
            stroke="rgba(255,255,255,0.4)"
            strokeWidth="0.4"
            transform={`translate(${leaf.x}, ${leaf.y}) rotate(${leaf.rotIn}) scale(${leaf.scale * 0.82})`}
          />
        ))}
      </g>

      {/* Khóa ngọc giao điểm 2 nhánh đáy */}
      <circle
        cx="60"
        cy="107.2"
        r={rank === 1 ? 4.6 : 4}
        fill={`url(#${jewelGradId})`}
        stroke="#ffffff"
        strokeWidth="1"
      />
      <circle cx="58.5" cy="105.8" r="1.2" fill="#ffffff" opacity="0.9" />
    </svg>
  );
}

/**
 * Viền hào quang ánh kim đa tầng khắc vạch tinh tế cho Mạnh Thường Quân & Đại Mạnh Thường Quân (tĩnh, uy nghiêm)
 */
function LuxuryDonorBezelSvg({
  isDiamond,
  uid,
  sizeStyle,
}: {
  isDiamond: boolean;
  uid: string;
  sizeStyle: string;
}) {
  const outerGrad = `ark-donor-bezel-out-${uid}`;
  const innerGrad = `ark-donor-bezel-in-${uid}`;

  return (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      aria-hidden="true"
      className="pointer-events-none absolute z-10"
      style={{
        width: sizeStyle,
        height: sizeStyle,
        filter: "drop-shadow(0 2px 6px rgba(0,0,0,0.35))",
      }}
    >
      <defs>
        <linearGradient id={outerGrad} x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
          {isDiamond ? (
            <>
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="35%" stopColor="#818cf8" />
              <stop offset="68%" stopColor="#fbbf24" />
              <stop offset="100%" stopColor="#22d3ee" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#92400e" />
              <stop offset="28%" stopColor="#fbbf24" />
              <stop offset="55%" stopColor="#fef08a" />
              <stop offset="82%" stopColor="#d97706" />
              <stop offset="100%" stopColor="#78350f" />
            </>
          )}
        </linearGradient>
        <linearGradient id={innerGrad} x1="100" y1="0" x2="0" y2="100" gradientUnits="userSpaceOnUse">
          {isDiamond ? (
            <>
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="50%" stopColor="#a5b4fc" />
              <stop offset="100%" stopColor="#67e8f9" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#fef9c3" />
              <stop offset="50%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b45309" />
            </>
          )}
        </linearGradient>
      </defs>

      {/* Lớp nền tối tạo độ tương phản tuyệt đối trên Light Mode */}
      <circle
        cx="50"
        cy="50"
        r="47.2"
        stroke={isDiamond ? "rgba(15, 23, 42, 0.45)" : "rgba(120, 53, 15, 0.48)"}
        strokeWidth="4.6"
      />

      {/* Vòng ngoài kim loại vát cạnh */}
      <circle cx="50" cy="50" r="47.2" stroke={`url(#${outerGrad})`} strokeWidth="3.1" />

      {/* Vòng khắc vạch định vị chính xác (Engraved Compass Ticks) */}
      <circle
        cx="50"
        cy="50"
        r="44.1"
        stroke={isDiamond ? "rgba(56, 189, 248, 0.72)" : "rgba(146, 64, 14, 0.62)"}
        strokeWidth="1.2"
        strokeDasharray="1.4 3.4"
      />

      {/* Vòng trong ánh kim sáng */}
      <circle cx="50" cy="50" r="42.1" stroke={`url(#${innerGrad})`} strokeWidth="1.35" />

      {/* 4 điểm chạm khắc kim loại tĩnh tại Đông-Tây-Nam-Bắc cho Đại Mạnh Thường Quân */}
      {isDiamond && (
        <>
          <circle cx="50" cy="2.8" r="2.1" fill="#ecfeff" stroke="#0284c7" strokeWidth="0.9" />
          <circle cx="97.2" cy="50" r="2.1" fill="#ecfeff" stroke="#7c3aed" strokeWidth="0.9" />
          <circle cx="50" cy="97.2" r="2.1" fill="#fef08a" stroke="#d97706" strokeWidth="0.9" />
          <circle cx="2.8" cy="50" r="2.1" fill="#ecfeff" stroke="#0891b2" strokeWidth="0.9" />
        </>
      )}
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
 * Huy hiệu Supporter ánh kim dùng chung trên Leaderboard, Donate & Profile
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

  // Khi kết hợp cùng vòng nguyệt quế Top 1–3, viền hào quang kim loại ôm rộng bên ngoài
  const bezelSize = validRank ? "calc(100% + 18px)" : "calc(100% + 12px)";

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${cfg.box} ${className}`}
    >
      {/* =====================================================================
          ÁNH SÁNG NỀN TỎA MỀM PHÍA SAU AVATAR (SANG TRỌNG, KHÔNG GÂY RỐI MẮT)
         ===================================================================== */}
      {(hasDonateFrame || validRank || isHighRealm) && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute ${cfg.auraPad} rounded-full blur-[7px] ${
            isDiamondDonor
              ? "bg-gradient-to-tr from-cyan-400/50 via-indigo-500/45 to-amber-300/45"
              : validRank === 1 || isGoldDonor
              ? "bg-amber-400/45 dark:bg-amber-400/35"
              : validRank === 2
              ? "bg-sky-400/40 dark:bg-cyan-400/30"
              : validRank === 3
              ? "bg-orange-400/35 dark:bg-amber-600/30"
              : "bg-teal-400/35 dark:bg-violet-400/35"
          }`}
        />
      )}

      {/* =====================================================================
          LỚP 1: VIỀN HÀO QUANG ÁNH KIM ĐA TẦNG (MẠNH THƯỜNG QUÂN / ĐẠI MTQ)
         ===================================================================== */}
      {hasDonateFrame && (
        <LuxuryDonorBezelSvg
          isDiamond={isDiamondDonor}
          uid={uid}
          sizeStyle={bezelSize}
        />
      )}

      {/* Cảnh giới cao >= 3000 khi không có Rank Top 3 hay Donate */}
      {isHighRealm && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute ${cfg.ringPad} rounded-full bg-gradient-to-tr from-teal-400 via-cyan-500 to-violet-500 opacity-90 z-10`}
        />
      )}

      {/* Viền lót tách nét giữa vòng kim loại và ảnh đại diện */}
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
          LỚP 2: VƯƠNG MIỆN LỚN + VÒNG NGUYỆT QUẾ KHỔNG LỒ 145% (RANK 1, 2, 3)
         ===================================================================== */}
      {validRank && (
        <>
          <TopRankCrownSvg
            rank={validRank}
            uid={uid}
            className={`absolute left-1/2 -translate-x-1/2 z-30 ${cfg.crownClass}`}
          />
          <GrandLaurelSvg rank={validRank} uid={uid} />
        </>
      )}

      {/* Huy hiệu vương miện góc dưới phải của Mạnh Thường Quân chỉ hiện khi ngoài Top 1–3 */}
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
