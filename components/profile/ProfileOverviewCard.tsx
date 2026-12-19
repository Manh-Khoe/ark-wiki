"use client";

import React, { useState } from "react";
import DecoratedAvatar, { SupporterBadgePill } from "@/components/DecoratedAvatar";
import PlayerIdBadge from "@/components/ui/PlayerIdBadge";
import ScoringRulesModal from "@/components/ui/ScoringRulesModal";
import { SupporterBadge, UserRankProgress } from "@/utils/supabase";
import { Share2, ThumbsUp, Sparkles, Info } from "lucide-react";

interface ProfileOverviewCardProps {
  avatarUrl: string;
  displayName: string;
  rankTitle: string;
  rankBadgeClass: string;
  rankInfo: UserRankProgress;
  supporterBadge: SupporterBadge | null;
  guildName?: string | null;
  playerId?: string | null;
  bio?: string | null;
  totalDonated: number;
  totalCounters: number;
  totalUpvotes: number;
  totalPoints: number;
  isVi: boolean;
  isAvatarLoading?: boolean;
  metaLine?: React.ReactNode;
  actionsSlot?: React.ReactNode;
}

export default function ProfileOverviewCard({
  avatarUrl,
  displayName,
  rankTitle,
  rankBadgeClass,
  rankInfo,
  supporterBadge,
  guildName,
  playerId,
  bio,
  totalDonated,
  totalCounters,
  totalUpvotes,
  totalPoints,
  isVi,
  isAvatarLoading = false,
  metaLine,
  actionsSlot,
}: ProfileOverviewCardProps) {
  const [scoringModalOpen, setScoringModalOpen] = useState(false);

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 sm:p-4 space-y-3">
      {/* Top Row: Avatar + Identity + Optional Actions Slot */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <DecoratedAvatar
            src={avatarUrl}
            alt={displayName}
            size="lg"
            totalDonated={totalDonated}
            points={totalPoints}
            isLoading={isAvatarLoading}
          />

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h2
                className={`text-sm sm:text-base font-black truncate max-w-full ${
                  supporterBadge?.tier === "diamond"
                    ? "ark-text-shine-diamond"
                    : supporterBadge
                    ? "ark-text-shine"
                    : "text-slate-900 dark:text-white"
                }`}
              >
                {displayName}
              </h2>
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold border whitespace-nowrap ${rankBadgeClass}`}
              >
                {rankTitle}
              </span>
              {supporterBadge && (
                <SupporterBadgePill
                  tier={supporterBadge.tier}
                  label={supporterBadge.label}
                />
              )}
              {guildName && (
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 whitespace-nowrap">
                  Guild: {guildName}
                </span>
              )}
              {playerId && <PlayerIdBadge playerId={playerId} size="sm" />}
            </div>

            <div className="flex items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-400 flex-wrap">
              {metaLine}
              {bio && (
                <span className="italic text-slate-500 dark:text-slate-400 truncate max-w-full sm:max-w-sm">
                  &quot;{bio}&quot;
                </span>
              )}
            </div>
          </div>
        </div>

        {actionsSlot && (
          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            {actionsSlot}
          </div>
        )}
      </div>

      {/* Compact 3-Stat Bar (Bài đã đăng • Lượt thích • Tổng điểm) */}
      <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-slate-100 dark:border-slate-800">
        <div className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/40 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5">
          <span className="text-[10.5px] sm:text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 truncate">
            <Share2 className="h-3 w-3 text-cyan-500 shrink-0" />
            <span className="truncate">{isVi ? "Bài đã đăng" : "Solutions"}</span>
          </span>
          <span className="text-sm sm:text-base font-black text-cyan-600 dark:text-cyan-400 tabular-nums">
            {totalCounters}
          </span>
        </div>

        <div className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/40 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5">
          <span className="text-[10.5px] sm:text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 truncate">
            <ThumbsUp className="h-3 w-3 text-amber-500 shrink-0" />
            <span className="truncate">{isVi ? "Lượt thích" : "Votes"}</span>
          </span>
          <span className="text-sm sm:text-base font-black text-amber-500 tabular-nums">
            {totalUpvotes}
          </span>
        </div>

        <div className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/40 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5">
          <span className="text-[10.5px] sm:text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 truncate">
            <Sparkles className="h-3 w-3 text-indigo-400 shrink-0" />
            <span className="truncate">{isVi ? "Tổng điểm" : "Points"}</span>
          </span>
          <span className="text-sm sm:text-base font-black text-slate-900 dark:text-white tabular-nums">
            {totalPoints.toLocaleString()}
          </span>
        </div>
      </div>

      {/* Thinner Cultivation Realm Progress Bar */}
      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
          <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300 flex-wrap">
            <Sparkles className="h-3.5 w-3.5 text-cyan-500 shrink-0" />
            <span>{rankTitle}</span>
            <span className="text-slate-400">({rankInfo.progressPercent}%)</span>
            <button
              type="button"
              onClick={() => setScoringModalOpen(true)}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 hover:border-cyan-500/50 text-[10px] font-bold text-cyan-600 dark:text-cyan-400 transition-colors"
            >
              <Info className="h-3 w-3 shrink-0" />
              <span>{isVi ? "Cách tính điểm" : "Scoring Rules"}</span>
            </button>
          </div>
          {rankInfo.nextRankName ? (
            <span className="text-[10.5px] text-slate-500 dark:text-slate-400">
              {isVi ? "Kế tiếp: " : "Next: "}
              <strong className="text-cyan-600 dark:text-cyan-400">{rankInfo.nextRankName}</strong>
              {" • "}
              {isVi
                ? `cần +${rankInfo.pointsToNext.toLocaleString()}đ`
                : `+${rankInfo.pointsToNext.toLocaleString()} pts`}
            </span>
          ) : (
            <span className="text-[10.5px] font-bold text-amber-500">
              {isVi ? "Đạt cảnh giới tối đa" : "Max Realm Reached"}
            </span>
          )}
        </div>

        <div className="relative w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-cyan-500 via-indigo-500 to-amber-500 transition-all duration-500 rounded-full"
            style={{ width: `${rankInfo.progressPercent}%` }}
          />
        </div>
      </div>

      <ScoringRulesModal
        isOpen={scoringModalOpen}
        onClose={() => setScoringModalOpen(false)}
      />
    </div>
  );
}
