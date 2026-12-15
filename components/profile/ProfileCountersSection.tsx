"use client";

import React, { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import { findCharacterByName, SlotCharacter } from "@/data/mockCharacters";
import CharacterCard from "@/components/matchup/CharacterCard";
import CustomSelect from "@/components/ui/CustomSelect";
import {
  formatShortCharName,
  getTacticalTag,
  matchesVietnameseSearch,
  TacticalTag,
} from "@/utils/supabase";
import {
  Swords,
  ArrowRight,
  Loader2,
  Search,
  X,
  ArrowUpDown,
  Clock,
  ThumbsUp,
  Edit3,
  Trash2,
  Quote,
  ChevronDown,
} from "lucide-react";

export interface ProfileCounterItem {
  id: string;
  matchup_id: string;
  author_id: string;
  note?: string;
  votes: number;
  tags?: string[];
  created_at?: string;
  matchup?: {
    id: string;
    mode: "gvg" | "arena";
    season_id?: string;
  } | null;
  defenseTeam: SlotCharacter[];
  counterTeam: SlotCharacter[];
}

interface ProfileCountersSectionProps {
  counters: ProfileCounterItem[];
  isLoading?: boolean;
  tacticalTags: TacticalTag[];
  isVi: boolean;
  isOwnProfile?: boolean;
  currentUserId?: string | null;
  onRequestDelete?: (counterId: string) => void;
}

const INITIAL_VISIBLE_COUNTERS = 15;

export default function ProfileCountersSection({
  counters,
  isLoading = false,
  tacticalTags,
  isVi,
  isOwnProfile = false,
  currentUserId = null,
  onRequestDelete,
}: ProfileCountersSectionProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [modeFilter, setModeFilter] = useState<"all" | "gvg" | "arena">("all");
  const [sortBy, setSortBy] = useState<
    "newest" | "oldest" | "most_votes" | "least_votes"
  >("newest");
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_COUNTERS);

  const filteredCounters = useMemo(() => {
    let list = [...counters];

    if (modeFilter !== "all") {
      list = list.filter((c) => (c.matchup?.mode || "gvg") === modeFilter);
    }

    if (searchTerm.trim()) {
      list = list.filter((c) => {
        const matchDef = c.defenseTeam.some((s) =>
          matchesVietnameseSearch(s.name, searchTerm)
        );
        const matchOff = c.counterTeam.some((s) =>
          matchesVietnameseSearch(s.name, searchTerm)
        );
        const matchNote = matchesVietnameseSearch(c.note || "", searchTerm);
        const matchTag = (c.tags || []).some((tg) =>
          matchesVietnameseSearch(tg, searchTerm)
        );
        return matchDef || matchOff || matchNote || matchTag;
      });
    }

    list.sort((a, b) => {
      const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
      const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
      if (sortBy === "oldest") return timeA - timeB;
      if (sortBy === "most_votes") {
        return (b.votes || 0) - (a.votes || 0) || timeB - timeA;
      }
      if (sortBy === "least_votes") {
        return (a.votes || 0) - (b.votes || 0) || timeB - timeA;
      }
      return timeB - timeA;
    });

    return list;
  }, [counters, modeFilter, searchTerm, sortBy]);

  // Reset phân trang về 15 mỗi khi đổi bộ lọc hoặc tiêu chí sắp xếp
  useEffect(() => {
    setVisibleCount(INITIAL_VISIBLE_COUNTERS);
  }, [searchTerm, modeFilter, sortBy]);

  const visibleCounters = useMemo(
    () => filteredCounters.slice(0, visibleCount),
    [filteredCounters, visibleCount]
  );
  const remainingCount = Math.max(0, filteredCounters.length - visibleCount);
  const hasActiveFilter = searchTerm.trim().length > 0 || modeFilter !== "all";

  return (
    <div className="space-y-3">
      {/* Header tiêu đề danh sách kèm bộ đếm động */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2 min-w-0">
          <Swords className="h-4 w-4 text-cyan-500 shrink-0" />
          <h2 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
            {hasActiveFilter
              ? isVi
                ? `Hiển thị ${filteredCounters.length} / ${counters.length} bài`
                : `Showing ${filteredCounters.length} / ${counters.length} solutions`
              : isVi
              ? `Đang hiển thị ${counters.length} bài`
              : `Showing ${counters.length} solutions`}
          </h2>
        </div>

        {isOwnProfile ? (
          <Link
            href="/"
            className="text-xs font-semibold text-cyan-600 dark:text-cyan-400 hover:underline inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
          >
            <span>{isVi ? "+ Đóng góp thêm" : "+ Contribute more"}</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        ) : (
          <span className="text-[11px] text-slate-400 hidden sm:inline shrink-0">
            {isVi ? "Tổng hợp từ Bàn Chiến Thuật" : "Synced from Tactical Board"}
          </span>
        )}
      </div>

      {isLoading && counters.length === 0 ? (
        <div className="flex items-center justify-center py-12 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <Loader2 className="h-6 w-6 animate-spin text-cyan-500" />
        </div>
      ) : counters.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mx-auto">
            <Swords className="h-6 w-6" />
          </div>
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
            {isOwnProfile
              ? isVi
                ? "Bạn chưa chia sẻ bài giải mã nào."
                : "You haven't shared any counter solutions yet."
              : isVi
              ? "Chiến lược gia này chưa công khai giải pháp counter nào."
              : "This tactician hasn't published any counter solutions yet."}
          </p>
          {isOwnProfile && (
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              {isVi
                ? "Hãy vào Bàn Chiến Thuật xếp đội hình phá tháp và lưu giải pháp đầu tiên để nhận điểm cống hiến!"
                : "Head to the Tactical Board and save your first counter strategy to earn contribution points!"}
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {/* Thanh Công Cụ Tìm Kiếm, Lọc Chế Độ & CustomSelect Sắp Xếp */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            {/* Ô tìm kiếm theo tướng hoặc ghi chú */}
            <div className="relative flex-1 min-w-0">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={
                  isVi
                    ? "Tìm theo tên tướng (thủ/công) hoặc ghi chú..."
                    : "Search by hero name (def/atk) or note..."
                }
                className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 pl-8.5 pr-8 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 outline-none focus:border-cyan-500 dark:focus:border-cyan-400 transition"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Bộ lọc Chế độ + CustomSelect Sắp xếp */}
            <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 shrink-0">
              <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                {(
                  [
                    { id: "all", labelVi: "Tất cả", labelEn: "All" },
                    { id: "gvg", labelVi: "GVG", labelEn: "GVG" },
                    { id: "arena", labelVi: "Arena", labelEn: "Arena" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setModeFilter(opt.id)}
                    className={`min-h-[30px] px-2.5 py-1 rounded-md text-[11px] font-bold transition whitespace-nowrap ${
                      modeFilter === opt.id
                        ? "bg-white dark:bg-slate-800 text-cyan-600 dark:text-cyan-400 shadow-2xs"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    {isVi ? opt.labelVi : opt.labelEn}
                  </button>
                ))}
              </div>

              <CustomSelect
                value={sortBy}
                onChange={setSortBy}
                align="right"
                icon={<ArrowUpDown className="h-3.5 w-3.5" />}
                ariaLabel={isVi ? "Sắp xếp bài giải mã" : "Sort solutions"}
                buttonClassName="bg-slate-50 dark:bg-slate-950"
                options={[
                  { value: "newest", label: isVi ? "Mới nhất" : "Newest" },
                  { value: "oldest", label: isVi ? "Cũ nhất" : "Oldest" },
                  {
                    value: "most_votes",
                    label: isVi ? "Nhiều lượt thích nhất" : "Most Votes",
                  },
                  {
                    value: "least_votes",
                    label: isVi ? "Ít lượt thích nhất" : "Fewest Votes",
                  },
                ]}
              />
            </div>
          </div>

          {filteredCounters.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center space-y-2">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {isVi
                  ? "Không có bài giải mã nào khớp với bộ lọc hiện tại."
                  : "No counter solutions match your current filter."}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchTerm("");
                  setModeFilter("all");
                  setSortBy("newest");
                }}
                className="text-xs font-bold text-cyan-600 dark:text-cyan-400 hover:underline"
              >
                {isVi ? "Đặt lại bộ lọc" : "Reset filters"}
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3.5">
                {visibleCounters.map((c, idx) => {
                  const mode = c.matchup?.mode || "gvg";
                  const isGvg = mode === "gvg";
                  const canManageCard = Boolean(
                    currentUserId && c.author_id && c.author_id === currentUserId
                  );

                  return (
                    <div
                      key={c.id || idx}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 sm:p-4 space-y-3 hover:border-slate-300 dark:hover:border-slate-700 transition"
                    >
                      {/* Header gọn trên Mobile: Mode + Ngày đăng + Vote bên trái, Cụm nút [✎ Sửa] & [🗑 Xóa] chỉ hiện nếu là bài của chính mình */}
                      <div className="space-y-2 pb-2.5 border-b border-slate-100 dark:border-slate-800 text-xs">
                        <div className="flex items-center justify-between gap-2 min-w-0">
                          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap min-w-0">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider whitespace-nowrap ${
                                isGvg
                                  ? "bg-rose-500/10 text-rose-500 border border-rose-500/20"
                                  : "bg-indigo-500/10 text-indigo-400 border border-indigo-500/20"
                              }`}
                            >
                              {isGvg ? "GVG 3v3" : "Arena 4v4"}
                            </span>

                            {c.created_at && (
                              <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 whitespace-nowrap">
                                <Clock className="h-3 w-3 shrink-0" />
                                {new Date(c.created_at).toLocaleDateString(
                                  isVi ? "vi-VN" : "en-US"
                                )}
                              </span>
                            )}

                            <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/10 px-1.5 py-0.5 text-[11px] text-amber-500 font-bold border border-amber-500/20 whitespace-nowrap">
                              <ThumbsUp className="h-3 w-3 shrink-0" />
                              <span>{c.votes}</span>
                            </span>
                          </div>

                          {canManageCard && (
                            <div className="flex items-center gap-1.5 shrink-0">
                              <Link
                                href={`/?edit=${encodeURIComponent(c.id)}`}
                                className="min-h-[32px] inline-flex items-center gap-1 rounded-lg bg-cyan-500/10 hover:bg-cyan-500 text-cyan-700 hover:text-white dark:text-cyan-400 dark:hover:text-white border border-cyan-500/30 px-2.5 py-1 text-[11px] font-bold transition-colors whitespace-nowrap"
                                title={
                                  isVi
                                    ? "Nạp bài giải mã lên Bàn Chiến Thuật để chỉnh sửa (giữ nguyên lượt thích)"
                                    : "Edit this solution on Tactical Board (keeps votes)"
                                }
                              >
                                <Edit3 className="h-3 w-3 shrink-0" />
                                <span>{isVi ? "Sửa" : "Edit"}</span>
                              </Link>

                              {onRequestDelete && (
                                <button
                                  type="button"
                                  onClick={() => onRequestDelete(c.id)}
                                  className="min-h-[32px] inline-flex items-center gap-1 rounded-lg bg-rose-500/10 hover:bg-rose-600 text-rose-600 hover:text-white dark:text-rose-400 dark:hover:text-white border border-rose-500/30 px-2.5 py-1 text-[11px] font-bold transition-colors whitespace-nowrap"
                                  title={
                                    isVi ? "Xóa bài giải mã này" : "Delete this solution"
                                  }
                                >
                                  <Trash2 className="h-3 w-3 shrink-0" />
                                  <span>{isVi ? "Xóa" : "Delete"}</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {c.tags && c.tags.length > 0 && (
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {c.tags.map((tId) => {
                              const tagCfg = getTacticalTag(tId, tacticalTags);
                              return (
                                <span
                                  key={tId}
                                  style={tagCfg?.customStyle}
                                  className={`px-1.5 py-0.2 rounded text-[10px] font-semibold border ${
                                    tagCfg
                                      ? `${tagCfg.bgClass} ${tagCfg.textClass} ${tagCfg.borderClass}`
                                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                                  }`}
                                >
                                  {tagCfg?.label || tId}
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Matchup Teams Row */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                        {/* Defense Team */}
                        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800/60 space-y-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-rose-500 flex items-center gap-1">
                            <span>🎯</span> {isVi ? "Đội Thủ Mục Tiêu:" : "Target Defense:"}
                          </span>
                          <div className="flex items-center gap-2 flex-wrap">
                            {c.defenseTeam.length > 0 ? (
                              c.defenseTeam.map((slot, sIdx) => {
                                const char = findCharacterByName(slot.name);
                                if (!char) {
                                  return (
                                    <div
                                      key={sIdx}
                                      title={slot.name}
                                      className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300"
                                    >
                                      {formatShortCharName(slot.name)}
                                    </div>
                                  );
                                }
                                return (
                                  <div key={sIdx} className="scale-90 origin-left">
                                    <CharacterCard
                                      character={char}
                                      bond={slot.bond}
                                      gears={slot.gears}
                                      isDraggable={false}
                                      size="sm"
                                    />
                                  </div>
                                );
                              })
                            ) : (
                              <span className="text-xs text-slate-400 italic">
                                {isVi
                                  ? "Không có dữ liệu tướng thủ"
                                  : "No defense hero data"}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Offense Team */}
                        <div className="p-3 rounded-xl bg-cyan-50/40 dark:bg-cyan-950/20 border border-cyan-100 dark:border-cyan-900/30 space-y-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-400 flex items-center gap-1">
                            <span>⚡</span> {isVi ? "Đội Hình Khắc Chế:" : "Counter Team:"}
                          </span>
                          <div className="flex items-center gap-2 flex-wrap">
                            {c.counterTeam.length > 0 ? (
                              c.counterTeam.map((slot, sIdx) => {
                                const char = findCharacterByName(slot.name);
                                if (!char) {
                                  return (
                                    <div
                                      key={sIdx}
                                      title={slot.name}
                                      className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300"
                                    >
                                      {formatShortCharName(slot.name)}
                                    </div>
                                  );
                                }
                                return (
                                  <div key={sIdx} className="scale-90 origin-left">
                                    <CharacterCard
                                      character={char}
                                      bond={slot.bond}
                                      gears={slot.gears}
                                      isDraggable={false}
                                      size="sm"
                                    />
                                  </div>
                                );
                              })
                            ) : (
                              <span className="text-xs text-slate-400 italic">
                                {isVi
                                  ? "Không có dữ liệu tướng công"
                                  : "No offense hero data"}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Strategy Note */}
                      {c.note && (
                        <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/30 border border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2">
                          <Quote className="h-3.5 w-3.5 text-cyan-500 shrink-0 mt-0.5" />
                          <p className="leading-relaxed">&quot;{c.note}&quot;</p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {remainingCount > 0 && (
                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      setVisibleCount((prev) => prev + INITIAL_VISIBLE_COUNTERS)
                    }
                    className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-cyan-500/50 hover:text-cyan-600 dark:hover:text-cyan-400 px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 shadow-2xs transition active:scale-95"
                  >
                    <ChevronDown className="h-3.5 w-3.5 text-cyan-500 shrink-0" />
                    <span>
                      {isVi
                        ? `Xem thêm (${remainingCount} bài còn lại)`
                        : `Show more (${remainingCount} remaining)`}
                    </span>
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
