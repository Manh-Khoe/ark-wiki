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
  ChevronDown,
  Lock,
} from "lucide-react";
import {
  RANK_TIERS,
  DEFAULT_CHALLENGE_CONFIG,
  fetchChallengeConfig,
  fetchMaxServerScore,
} from "@/utils/supabase";
import { HallOfFameIcon } from "@/components/icons/GameIcons";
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
  const [maxServerScore, setMaxServerScore] = useState<number>(0);
  const [showRanks, setShowRanks] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let mounted = true;
    fetchChallengeConfig().then((cfg) => {
      if (mounted) setX3Threshold(cfg.x3_boost_threshold);
    });
    fetchMaxServerScore().then((score) => {
      if (mounted) setMaxServerScore(score);
    });

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      mounted = false;
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  const ascendingRanks = useMemo(() => [...RANK_TIERS].reverse(), []);
  const highestReachedIndex = useMemo(() => {
    let highest = 0;
    ascendingRanks.forEach((tier, idx) => {
      if (maxServerScore >= tier.minPoints) {
        highest = idx;
      }
    });
    return highest;
  }, [ascendingRanks, maxServerScore]);
  const unlockedRealmsCount = highestReachedIndex + 1;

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
        className="w-full max-w-xl max-h-[88vh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start sm:items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 shrink-0">
          <div className="flex items-start sm:items-center gap-2.5 min-w-0">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20 mt-0.5 sm:mt-0">
              <Info className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white leading-snug">
                {isVi ? "Cách Tính Điểm & Cảnh Giới" : "Scoring Rules & Cultivation Realms"}
              </h3>
              <p className="text-[11px] leading-snug text-slate-500 dark:text-slate-400 break-words">
                {isVi
                  ? "Quy chuẩn cộng điểm đóng góp và bảng thăng cấp Cảnh Giới"
                  : "Contribution point formula and realm progression tiers"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="shrink-0 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
            aria-label={isVi ? "Đóng" : "Close"}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-4 text-xs">
          {/* 1. Quy đổi điểm đóng góp (Trung tính Slate/Zinc + nhấn Cyan) */}
          <div className="space-y-2">
            <h4 className="font-extrabold text-slate-800 dark:text-slate-100 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-cyan-500" />
              <span>{isVi ? "1. Quy Đổi Điểm Thưởng" : "1. Point Rewards"}</span>
            </h4>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 divide-y divide-slate-200/80 dark:divide-slate-800/80">
              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                  <Swords className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  <span>{isVi ? "Giải pháp mới" : "New Counter Solution"}</span>
                </span>
                <span className="px-2 py-0.5 rounded-md bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20 font-black whitespace-nowrap">
                  +20đ
                </span>
              </div>

              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                  <ThumbsUp className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  <span>{isVi ? "Mỗi lượt thích (Hữu ích)" : "Per Upvote Received"}</span>
                </span>
                <span className="px-2 py-0.5 rounded-md bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20 font-black whitespace-nowrap">
                  +100đ
                </span>
              </div>

              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                  <Heart className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  <span>{isVi ? "Donate duy trì server" : "Server Support Donation"}</span>
                </span>
                <span className="px-2 py-0.5 rounded-md bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20 font-black whitespace-nowrap">
                  +50đ / 1.000đ
                </span>
              </div>

              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                  <Flame className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  <span>{isVi ? "Đăng Thử Thách được giải" : "Solved Challenge Poster"}</span>
                </span>
                <span className="px-2 py-0.5 rounded-md bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20 font-black whitespace-nowrap">
                  +20đ
                </span>
              </div>

              <div className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="font-semibold text-slate-800 dark:text-slate-100">
                    {isVi
                      ? "Phá giải Thử Thách đầu tiên"
                      : "First to Solve a Challenge"}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {isVi
                      ? `Mặc định x2 (+40đ). Từ ${x3Threshold} người cần (người đăng + ${extraNeedsForX3}+ lượt +1) nâng lên x3 (+60đ).`
                      : `Default x2 (+40 pts). With ${x3Threshold}+ players needing it (poster + ${extraNeedsForX3}+ boosts), upgraded to x3 (+60 pts).`}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="px-2 py-0.5 rounded-md bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20 font-black whitespace-nowrap">
                    x2 (+40đ)
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-cyan-600 text-white font-black whitespace-nowrap">
                    x3 (+60đ)
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 2. Lưu ý chống farm điểm */}
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 space-y-1.5">
            <h4 className="font-extrabold text-slate-800 dark:text-slate-100 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
              <ShieldAlert className="h-3.5 w-3.5 text-slate-400 shrink-0" />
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
                  ? "Bài giải pháp hoặc Thử Thách vi phạm / spam bị xóa sẽ bị thu hồi điểm và có thể bị phạt thêm điểm."
                  : "Spam or violating submissions deleted by Admins will forfeit earned points and may incur penalty deductions."}
              </li>
            </ul>
          </div>

          {/* 3. Bảng mốc 20 Cảnh Giới (Thu gọn mặc định) */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowRanks((prev) => !prev)}
              aria-expanded={showRanks}
              className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-slate-100/80 dark:hover:bg-slate-800/40 transition-colors"
            >
              <span className="font-extrabold text-slate-800 dark:text-slate-100 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                <HallOfFameIcon className="h-4 w-4 text-cyan-500 shrink-0" />
                <span>
                  {isVi
                    ? `Xem bảng ${ascendingRanks.length} Cảnh Giới`
                    : `View ${ascendingRanks.length} Cultivation Realms`}
                </span>
              </span>
              <ChevronDown
                className={`h-4 w-4 text-slate-400 transition-transform duration-200 ${
                  showRanks ? "rotate-180 text-cyan-500" : ""
                }`}
              />
            </button>

            {showRanks && (
              <div className="p-3 pt-2.5 border-t border-slate-200/80 dark:border-slate-800/80 space-y-2.5">
                <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  {isVi ? (
                    <>
                      Đã khai mở{" "}
                      <strong className="text-cyan-600 dark:text-cyan-400 font-bold">
                        {unlockedRealmsCount}/{ascendingRanks.length}
                      </strong>{" "}
                      cảnh giới • Các cảnh giới cao hơn sẽ lộ diện khi có chiến lược gia tiến gần
                    </>
                  ) : (
                    <>
                      Unlocked{" "}
                      <strong className="text-cyan-600 dark:text-cyan-400 font-bold">
                        {unlockedRealmsCount}/{ascendingRanks.length}
                      </strong>{" "}
                      realms • Higher realms will be revealed as tacticians approach them
                    </>
                  )}
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {ascendingRanks.map((tier, idx) => {
                    const isNextTarget = idx === highestReachedIndex + 1;
                    const isMysteryLocked = idx > highestReachedIndex + 1;

                    if (isMysteryLocked) {
                      return (
                        <div
                          key={`locked-realm-${idx + 1}`}
                          className="px-2.5 py-1.5 rounded-lg border border-dashed border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/50 flex flex-col gap-0.5 select-none opacity-80"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[9.5px] font-mono text-slate-400 dark:text-slate-500">
                              #{idx + 1}
                            </span>
                            <span className="text-[10px] font-mono font-semibold text-slate-400 dark:text-slate-500">
                              {isVi ? "??? đ" : "??? pts"}
                            </span>
                          </div>
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold border border-slate-200 dark:border-slate-800 bg-slate-200/60 dark:bg-slate-800/70 text-slate-500 dark:text-slate-400">
                            <Lock className="h-2.5 w-2.5 shrink-0 opacity-75" />
                            <span>???</span>
                          </span>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={tier.title}
                        className={`px-2.5 py-1.5 rounded-lg border flex flex-col gap-0.5 ${
                          isNextTarget
                            ? "border-cyan-500/35 bg-cyan-500/[0.04] dark:bg-slate-900"
                            : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="inline-flex items-center gap-1 text-[9.5px] font-mono text-slate-400">
                            <span>#{idx + 1}</span>
                            {isNextTarget && (
                              <span className="px-1 py-0.1 rounded bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border border-cyan-500/25 font-sans text-[8.5px] font-bold leading-tight whitespace-nowrap">
                                {isVi ? "Kế tiếp" : "Next"}
                              </span>
                            )}
                          </span>
                          <span className="text-[10px] font-mono font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {tier.minPoints === 0
                              ? isVi
                                ? "< 500đ"
                                : "< 500"
                              : `${tier.minPoints.toLocaleString("vi-VN")}${isVi ? "đ+" : "+"}`}
                          </span>
                        </div>
                        <span
                          className={`inline-block px-1.5 py-0.5 rounded text-[10px] border truncate ${tier.badgeClass}`}
                          title={tier.title}
                        >
                          {tier.title}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 whitespace-nowrap rounded-xl bg-cyan-500 hover:bg-cyan-600 active:scale-95 px-5 py-2 text-xs font-bold text-white shadow-xs transition"
          >
            {isVi ? "Đã hiểu" : "Got it"}
          </button>
        </div>
      </div>
    </div>
  );
}
