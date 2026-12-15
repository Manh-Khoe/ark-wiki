"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  X,
  Info,
  Sparkles,
  Flame,
  ThumbsUp,
  Swords,
  Heart,
  ShieldAlert,
  Crown,
} from "lucide-react";
import {
  RANK_TIERS,
  DEFAULT_CHALLENGE_CONFIG,
  fetchChallengeConfig,
} from "@/utils/supabase";
import { useLanguage } from "@/contexts/LanguageContext";

interface ScoringRulesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function ScoringRulesModal({
  isOpen,
  onClose,
}: ScoringRulesModalProps) {
  const { language } = useLanguage();
  const isVi = language === "vi";
  const [x3Threshold, setX3Threshold] = useState<number>(
    DEFAULT_CHALLENGE_CONFIG.x3_boost_threshold
  );

  useEffect(() => {
    if (!isOpen) return;
    let mounted = true;
    fetchChallengeConfig().then((cfg) => {
      if (mounted) setX3Threshold(cfg.x3_boost_threshold);
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      mounted = false;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  const ascendingRanks = useMemo(() => [...RANK_TIERS].reverse(), []);

  if (!isOpen) return null;

  const extraNeedsForX3 = Math.max(1, x3Threshold - 1);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={isVi ? "Cách tính điểm & Cảnh giới" : "Scoring Rules & Realms"}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 shrink-0">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border border-cyan-500/25">
              <Info className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                {isVi ? "Cách Tính Điểm & Cảnh Giới" : "Scoring Rules & Cultivation Realms"}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isVi
                  ? "Quy chuẩn cộng điểm đóng góp và bảng thăng cấp Cảnh Giới"
                  : "Contribution point formula and realm progression tiers"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
            aria-label={isVi ? "Đóng" : "Close"}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto p-4 sm:p-5 space-y-5 text-xs">
          {/* 1. Quy đổi điểm đóng góp */}
          <div className="space-y-2.5">
            <h4 className="font-extrabold text-slate-800 dark:text-slate-100 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              <span>{isVi ? "1. Quy Đổi Điểm Thưởng" : "1. Point Rewards"}</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200">
                  <Swords className="h-4 w-4 text-cyan-500 shrink-0" />
                  <span>{isVi ? "Giải pháp mới" : "New Counter Solution"}</span>
                </span>
                <span className="px-2 py-0.5 rounded-md bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 font-black whitespace-nowrap">
                  +20đ
                </span>
              </div>

              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200">
                  <ThumbsUp className="h-4 w-4 text-amber-500 shrink-0" />
                  <span>{isVi ? "Mỗi lượt thích (Hữu ích)" : "Per Upvote Received"}</span>
                </span>
                <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-600 dark:text-amber-400 font-black whitespace-nowrap">
                  +100đ
                </span>
              </div>

              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200">
                  <Heart className="h-4 w-4 text-rose-500 shrink-0" />
                  <span>{isVi ? "Donate duy trì server" : "Server Support Donation"}</span>
                </span>
                <span className="px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-600 dark:text-rose-400 font-black whitespace-nowrap">
                  +50đ / 1.000đ
                </span>
              </div>

              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200">
                  <Flame className="h-4 w-4 text-orange-500 shrink-0" />
                  <span>{isVi ? "Đăng Thử Thách được giải" : "Solved Challenge Poster"}</span>
                </span>
                <span className="px-2 py-0.5 rounded-md bg-orange-500/15 text-orange-600 dark:text-orange-400 font-black whitespace-nowrap">
                  +20đ
                </span>
              </div>
            </div>

            {/* Phá giải Thử Thách đầu tiên */}
            <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/5 dark:bg-amber-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="space-y-0.5">
                <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Flame className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                  <span>
                    {isVi
                      ? "Phá giải Thử Thách đầu tiên:"
                      : "First to Solve a Challenge:"}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  {isVi
                    ? `Mặc định thưởng x2 (+40đ). Khi kèo có từ ${x3Threshold} người cần trở lên (người đăng + tối thiểu ${extraNeedsForX3} lượt +1 Cần giải), thưởng nâng lên x3 (+60đ)!`
                    : `Default x2 (+40 pts). Upgraded to x3 (+60 pts) when at least ${x3Threshold} players need a solution (poster + ${extraNeedsForX3}+ boosts)!`}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 font-black">
                  x2 (+40đ)
                </span>
                <span className="px-2 py-0.5 rounded-md bg-gradient-to-r from-amber-500 to-rose-500 text-white font-black shadow-2xs">
                  x3 (+60đ)
                </span>
              </div>
            </div>
          </div>

          {/* 2. Lưu ý chống farm điểm */}
          <div className="p-3 rounded-xl border border-rose-500/25 bg-rose-500/5 dark:bg-rose-950/20 space-y-1.5">
            <h4 className="font-extrabold text-rose-600 dark:text-rose-400 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              <span>{isVi ? "2. Quy Tắc Chống Farm Điểm" : "2. Anti-Abuse Policy"}</span>
            </h4>
            <ul className="space-y-1 text-[11.5px] text-slate-600 dark:text-slate-300 list-disc pl-4">
              <li>
                {isVi
                  ? "Tự hỏi tự giải (tác giả Thử Thách tự phá giải kèo của chính mình) không được cộng điểm thưởng."
                  : "Self-solving your own challenge does not grant bonus challenge points."}
              </li>
              <li>
                {isVi
                  ? "Bài giải pháp hoặc Thử Thách vi phạm / spam bị xóa sẽ bị thu hồi điểm và có thể bị phạt thêm điểm (penalty_points)."
                  : "Spam or violating submissions deleted by Admins will forfeit earned points and may incur penalty points."}
              </li>
            </ul>
          </div>

          {/* 3. Bảng tóm tắt 20 mốc Cảnh Giới */}
          <div className="space-y-2">
            <h4 className="font-extrabold text-slate-800 dark:text-slate-100 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
              <Crown className="h-3.5 w-3.5 text-indigo-500" />
              <span>
                {isVi
                  ? `3. Bảng Mốc ${ascendingRanks.length} Cảnh Giới Tu Tiên`
                  : `3. ${ascendingRanks.length} Cultivation Realm Tiers`}
              </span>
            </h4>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {ascendingRanks.map((tier, idx) => (
                <div
                  key={tier.title}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 flex flex-col gap-0.5"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[9.5px] font-mono text-slate-400">
                      #{idx + 1}
                    </span>
                    <span className="text-[10px] font-mono font-bold text-slate-600 dark:text-slate-300">
                      {tier.minPoints === 0
                        ? "< 500đ"
                        : `${tier.minPoints.toLocaleString("vi-VN")}đ+`}
                    </span>
                  </div>
                  <span
                    className={`inline-block px-1.5 py-0.5 rounded text-[10px] border truncate ${tier.badgeClass}`}
                    title={tier.title}
                  >
                    {tier.title}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold hover:opacity-90 transition-opacity"
          >
            {isVi ? "Đã hiểu" : "Got it"}
          </button>
        </div>
      </div>
    </div>
  );
}
