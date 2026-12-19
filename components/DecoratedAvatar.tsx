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
  isLoading?: boolean;
}

const SIZE_CONFIG = {
  sm: {
    box: "w-8 h-8",
    text: "text-xs font-bold",
    ringPad: "-inset-1",
    diamondPad: "inset-[0px]",
    crownClass: "w-5 h-3.5 -top-[7px]",
    gemDot: "w-1 h-1",
  },
  md: {
    box: "w-10 h-10",
    text: "text-sm font-bold",
    ringPad: "-inset-1",
    diamondPad: "-inset-[1px]",
    crownClass: "w-6 h-4 -top-[9px]",
    gemDot: "w-1.5 h-1.5",
  },
  lg: {
    box: "w-14 h-14 sm:w-16 sm:h-16",
    text: "text-base sm:text-lg font-black",
    ringPad: "-inset-1",
    diamondPad: "-inset-[2px]",
    crownClass: "w-10 h-6.5 -top-[13px]",
    gemDot: "w-1.5 h-1.5",
  },
  xl: {
    box: "w-16 h-16 sm:w-20 sm:h-20",
    text: "text-xl sm:text-2xl font-black",
    ringPad: "-inset-1",
    diamondPad: "-inset-[3px]",
    crownClass: "w-12 h-7.5 -top-[16px]",
    gemDot: "w-2 h-2",
  },
} as const;

/**
 * Vương miện 3 đỉnh ở đỉnh đầu (nhấp nhô nhẹ nhàng với ark-crown-float)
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
      ? ["#fef08a", "#f59e0b", "#b45309"]
      : rank === 2
      ? ["#ffffff", "#7dd3fc", "#0284c7"]
      : ["#ffedd5", "#ea580c", "#78350f"];
  const gemColor =
    rank === 1 ? "#ef4444" : rank === 2 ? "#0ea5e9" : "#f59e0b";
  const strokeRim =
    rank === 1 ? "#fffbeb" : rank === 2 ? "#e0f2fe" : "#fef3c7";

  return (
    <svg
      viewBox="0 0 48 30"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none ark-crown-float ${className || ""}`}
      style={{ filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.45))" }}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="48" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={stops[0]} />
          <stop offset="50%" stopColor={stops[1]} />
          <stop offset="100%" stopColor={stops[2]} />
        </linearGradient>
      </defs>

      <path
        d="M8 24.5 C6.5 19 6 14 7.5 11.5 C9 9.5 11.5 12 14.5 15.5 C16.5 17.8 18.2 15.5 20.5 9.5 C21.8 6 26.2 6 27.5 9.5 C29.8 15.5 31.5 17.8 33.5 15.5 C36.5 12 39 9.5 40.5 11.5 C42 14 41.5 19 40 24.5 Q24 19.2 8 24.5 Z"
        fill={`url(#${gradId})`}
        stroke={strokeRim}
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      <path
        d="M7.8 24.5 Q24 19.2 40.2 24.5 Q40.6 26.5 39.2 27.2 Q24 22.2 8.8 27.2 Q7.4 26.5 7.8 24.5 Z"
        fill={`url(#${gradId})`}
        stroke={strokeRim}
        strokeWidth="0.9"
      />

      <circle cx="8.5" cy="10.2" r="2.1" fill={gemColor} stroke="#ffffff" strokeWidth="0.8" />
      <circle cx="24" cy="5.8" r="2.8" fill={gemColor} stroke="#ffffff" strokeWidth="1" />
      <circle cx="39.5" cy="10.2" r="2.1" fill={gemColor} stroke="#ffffff" strokeWidth="0.8" />
      <circle cx="23.2" cy="5" r="0.8" fill="#ffffff" opacity="0.95" />
    </svg>
  );
}

/**
 * Khung Hình Thoi Hình Học 45° xoay ngược chiều + nhịp thở đồng tâm cho Top 1, 2, 3
 */
function GeometricDiamondCrest({
  rank,
  diamondPad,
  gemDot,
}: {
  rank: 1 | 2 | 3;
  diamondPad: string;
  gemDot: string;
}) {
  if (rank === 1) {
    return (
      <div aria-hidden="true" className={`pointer-events-none absolute ${diamondPad} z-10`}>
        {/* Khung trong: xoay ngược chiều kim đồng hồ (26s) + nhịp thở */}
        <div className="pointer-events-none absolute inset-0 origin-center ark-diamond-ccw">
          <span className="absolute inset-0 origin-center rounded-[3px] border-[1.5px] border-amber-600/80 dark:border-amber-500/75 ark-diamond-breathe" />
        </div>

        {/* Khung ngoài: xoay thuận chiều kim đồng hồ (20s) + nhịp thở + 4 điểm sáng kim cương */}
        <div className="pointer-events-none absolute inset-0 origin-center ark-diamond-cw">
          <span className="absolute inset-0 origin-center rounded-[3px] border-[1.5px] border-amber-500 dark:border-amber-300 shadow-[0_0_8px_rgba(245,158,11,0.38)] ark-diamond-breathe">
            <span
              className={`absolute -top-1 -left-1 rounded-[1px] bg-amber-100 border border-amber-600/70 dark:border-amber-200 shadow-[0_0_6px_#fbbf24] animate-pulse ${gemDot}`}
            />
            <span
              className={`absolute -top-1 -right-1 rounded-[1px] bg-amber-100 border border-amber-600/70 dark:border-amber-200 shadow-[0_0_6px_#fbbf24] animate-pulse ${gemDot}`}
            />
            <span
              className={`absolute -bottom-1 -right-1 rounded-[1px] bg-amber-100 border border-amber-600/70 dark:border-amber-200 shadow-[0_0_6px_#fbbf24] animate-pulse ${gemDot}`}
            />
            <span
              className={`absolute -bottom-1 -left-1 rounded-[1px] bg-amber-100 border border-amber-600/70 dark:border-amber-200 shadow-[0_0_6px_#fbbf24] animate-pulse ${gemDot}`}
            />
          </span>
        </div>
      </div>
    );
  }

  if (rank === 2) {
    return (
      <div aria-hidden="true" className={`pointer-events-none absolute ${diamondPad} z-10`}>
        {/* Khung trong: Bạch Kim xoay ngược chiều + nhịp thở */}
        <div className="pointer-events-none absolute inset-0 origin-center ark-diamond-ccw">
          <span className="absolute inset-0 origin-center rounded-[3px] border-[1.5px] border-slate-400/80 dark:border-slate-300/70 ark-diamond-breathe" />
        </div>

        {/* Khung ngoài: Xanh Băng (#38bdf8) xoay thuận chiều + nhịp thở */}
        <div className="pointer-events-none absolute inset-0 origin-center ark-diamond-cw">
          <span className="absolute inset-0 origin-center rounded-[3px] border-[1.5px] border-sky-400 shadow-[0_0_6px_rgba(56,189,248,0.35)] ark-diamond-breathe" />
        </div>
      </div>
    );
  }

  return (
    <div aria-hidden="true" className={`pointer-events-none absolute ${diamondPad} z-10`}>
      {/* Khung Đồng Ánh Kim xoay thuận chiều + nhịp thở */}
      <div className="pointer-events-none absolute inset-0 origin-center ark-diamond-cw">
        <span className="absolute inset-0 origin-center rounded-[3px] border-[1.5px] border-amber-600 dark:border-amber-500 shadow-[0_0_5px_rgba(217,119,6,0.3)] ark-diamond-breathe" />
      </div>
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
      className={`ark-card-shimmer inline-flex items-center gap-0.5 rounded font-bold border shrink-0 whitespace-nowrap ${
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
  isLoading = false,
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
  const hasDonate = donated > 0;

  const validRank = rank === 1 || rank === 2 || rank === 3 ? rank : undefined;
  const isHighRealm = !hasDonate && !validRank && Number(points || 0) >= 3000;

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${cfg.box} ${className}`}
    >
      {/* =====================================================================
          HÀO QUANG TỎA MỀM ĐỒNG TÂM PHÍA SAU AVATAR
         ===================================================================== */}
      {(hasDonate || validRank || isHighRealm) && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-2.5 rounded-full blur-[8px]"
          style={{
            background:
              validRank && hasDonate
                ? "radial-gradient(circle, rgba(251,191,36,0.58) 0%, rgba(245,158,11,0.22) 55%, transparent 75%)"
                : isDiamondDonor
                ? "radial-gradient(circle, rgba(56,189,248,0.42) 0%, rgba(245,158,11,0.25) 55%, transparent 75%)"
                : validRank === 1 || hasDonate
                ? "radial-gradient(circle, rgba(245,158,11,0.38) 0%, transparent 70%)"
                : validRank === 2
                ? "radial-gradient(circle, rgba(56,189,248,0.32) 0%, transparent 70%)"
                : validRank === 3
                ? "radial-gradient(circle, rgba(217,119,6,0.28) 0%, transparent 70%)"
                : "radial-gradient(circle, rgba(20,184,166,0.28) 0%, transparent 70%)",
          }}
        />
      )}

      {/* =====================================================================
          KHUNG HÌNH THOI 45° ĐỐI XỨNG XOAY NGƯỢC CHIỀU & NHỊP THỞ (TOP 1–3)
         ===================================================================== */}
      {validRank && (
        <div
          className="pointer-events-none absolute inset-0 z-10"
          style={
            hasDonate
              ? { filter: "drop-shadow(0 0 8px rgba(245, 158, 11, 0.55))" }
              : undefined
          }
        >
          <GeometricDiamondCrest
            rank={validRank}
            diamondPad={cfg.diamondPad}
            gemDot={cfg.gemDot}
          />
        </div>
      )}

      {/* =====================================================================
          VIỀN TRÒN KIM LOẠI KÉP ĐỒNG TÂM TUYỆT ĐỐI (NGOÀI TOP 3 CÓ DONATE)
         ===================================================================== */}
      {!validRank && hasDonate && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute ${cfg.ringPad} rounded-full z-10 ${
            isDiamondDonor
              ? "border-[1.5px] border-cyan-500/85 dark:border-cyan-400/90 ring-1 ring-amber-400/75"
              : "border-[1.5px] border-amber-600/90 dark:border-amber-400/90"
          }`}
          style={{
            boxShadow: isDiamondDonor
              ? "inset 0 0 0 1px rgba(251, 191, 36, 0.7)"
              : "inset 0 0 0 1px rgba(251, 191, 36, 0.75)",
          }}
        >
          <span className="block w-full h-full rounded-full overflow-hidden ark-card-shimmer" />
        </div>
      )}

      {/* Viền thanh thoát cho Cảnh giới cao (>= 3000) khi không thuộc Top 3 hay Donate */}
      {isHighRealm && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute ${cfg.ringPad} rounded-full border-[1.5px] border-teal-500/70 dark:border-cyan-400/70 z-10`}
        />
      )}

      {/* Lớp tách nét mỏng đồng tâm giữa khung trang trí và ảnh tròn */}
      {(validRank || hasDonate || isHighRealm) && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-[1px] rounded-full bg-white dark:bg-slate-900 z-10"
        />
      )}

      {/* =====================================================================
          ẢNH ĐẠI DIỆN TRÒN BÊN TRONG (CHỈ ẢNH GIỮ rounded-full overflow-hidden)
         ===================================================================== */}
      <div
        className={`relative z-20 w-full h-full rounded-full overflow-hidden ${
          !validRank && !hasDonate && !isHighRealm
            ? "ring-1 ring-slate-200 dark:ring-slate-700"
            : ""
        }`}
      >
        {isLoading ? (
          <div
            className="w-full h-full bg-slate-200 dark:bg-slate-800 animate-pulse"
            aria-hidden="true"
          />
        ) : cleanSrc && !imgError ? (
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
          VƯƠNG MIỆN 3 ĐỈNH CHO TOP 1, 2, 3 (KHÔNG VẼ THÊM VƯƠNG MIỆN THỨ HAI)
         ===================================================================== */}
      {validRank && (
        <TopRankCrownSvg
          rank={validRank}
          uid={uid}
          className={`absolute left-1/2 -translate-x-1/2 z-30 ${cfg.crownClass}`}
        />
      )}
    </div>
  );
}
