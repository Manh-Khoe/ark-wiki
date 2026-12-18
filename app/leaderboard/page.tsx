"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { User } from "@supabase/supabase-js";
import {
  Trophy,
  Medal,
  ThumbsUp,
  ShieldCheck,
  ArrowRight,
  Sparkles,
  Users,
  Loader2,
  RefreshCw,
  Shield,
  Star,
  Swords,
  Crown,
  Search,
  Info,
} from "lucide-react";
import {
  supabase,
  isSupabaseConfigured,
  ContributorLeaderboardItem,
  getUserRankTitle,
  getUserRankBadgeClass,
  getPublicDisplayName,
  getUserAvatar,
  calculateContributorPoints,
  getSupporterBadge,
  matchesVietnameseSearch,
} from "@/utils/supabase";
import { useLanguage } from "@/contexts/LanguageContext";
import DecoratedAvatar, { SupporterBadgePill } from "@/components/DecoratedAvatar";
import BackToTopButton from "@/components/ui/BackToTopButton";
import ScoringRulesModal from "@/components/ui/ScoringRulesModal";

export default function LeaderboardPage() {
  const { language, t } = useLanguage();
  const isVi = language === "vi";
  const [leaderboard, setLeaderboard] = useState<ContributorLeaderboardItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [scoringModalOpen, setScoringModalOpen] = useState(false);

  const fetchLeaderboard = async () => {
    if (!isSupabaseConfigured) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from("contributor_leaderboard")
        .select("*")
        .order("total_points", { ascending: false });

      if (error) {
        console.error("Lỗi khi tải bảng xếp hạng:", error);
        return;
      }

      const rawRows = (data || []) as ContributorLeaderboardItem[];

      // Truy vấn thêm tổng tiền donate đã xác minh của từng thành viên
      const donatedMap = new Map<string, number>();
      const { data: donationsData } = await supabase
        .from("donations")
        .select("user_id, amount")
        .eq("is_verified", true)
        .not("user_id", "is", null);

      donationsData?.forEach((d: any) => {
        if (d?.user_id) {
          donatedMap.set(
            d.user_id,
            (donatedMap.get(d.user_id) || 0) + Number(d.amount || 0)
          );
        }
      });

      const existingIds = new Set(rawRows.map((r) => r.id).filter(Boolean));
      const extraDonorIds = Array.from(donatedMap.keys()).filter(
        (id) => !existingIds.has(id) && (donatedMap.get(id) || 0) > 0
      );
      const ids = Array.from(new Set([...existingIds, ...extraDonorIds]));
      const profileMap = new Map<
        string,
        {
          custom_avatar_url?: string | null;
          avatar_url?: string;
          penalty_points?: number | null;
          display_name?: string;
          ingame_name?: string | null;
          guild_name?: string | null;
          player_id?: string | null;
          bio?: string | null;
          custom_title?: string | null;
        }
      >();

      if (ids.length > 0) {
        const { data: profData, error: profErr } = await supabase
          .from("profiles")
          .select(
            "id, custom_avatar_url, avatar_url, penalty_points, display_name, ingame_name, guild_name, player_id, bio, custom_title"
          )
          .in("id", ids);

        if (!profErr && profData) {
          profData.forEach((p: any) => profileMap.set(p.id, p));
        } else {
          const { data: fallbackProf } = await supabase
            .from("profiles")
            .select(
              "id, avatar_url, penalty_points, display_name, ingame_name, guild_name, player_id, bio, custom_title"
            )
            .in("id", ids);
          fallbackProf?.forEach((p: any) => profileMap.set(p.id, p));
        }
      }

      const combinedRows: ContributorLeaderboardItem[] = [...rawRows];
      extraDonorIds.forEach((donorId) => {
        const prof = profileMap.get(donorId);
        if (prof) {
          combinedRows.push({
            id: donorId,
            display_name: prof.display_name || "",
            avatar_url: prof.avatar_url,
            custom_avatar_url: prof.custom_avatar_url ?? null,
            player_id: prof.player_id ?? null,
            ingame_name: prof.ingame_name ?? null,
            guild_name: prof.guild_name ?? null,
            bio: prof.bio ?? null,
            custom_title: prof.custom_title ?? null,
            penalty_points: prof.penalty_points ?? 0,
            total_donated: donatedMap.get(donorId) || 0,
            total_counters: 0,
            total_upvotes: 0,
            total_points: 0,
          });
        }
      });

      const normalized = combinedRows
        .map((row) => {
          const prof = profileMap.get(row.id);
          const penalty = prof?.penalty_points ?? row.penalty_points ?? 0;
          const totalDonated = donatedMap.has(row.id)
            ? donatedMap.get(row.id)!
            : Number(row.total_donated || 0);
          return {
            ...row,
            avatar_url: prof?.avatar_url || row.avatar_url,
            custom_avatar_url: prof?.custom_avatar_url ?? row.custom_avatar_url ?? null,
            penalty_points: penalty,
            total_donated: totalDonated,
            total_points: calculateContributorPoints(
              row.total_counters,
              row.total_upvotes,
              penalty,
              totalDonated,
              Number(row.challenge_bonus_points || 0)
            ),
          };
        })
        .sort((a, b) => b.total_points - a.total_points);

      setLeaderboard(normalized);
    } catch (err) {
      console.error("Lỗi fetchLeaderboard:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLeaderboard();

    if (isSupabaseConfigured) {
      supabase.auth.getSession().then(({ data: { session } }) => {
        const nextUser = session?.user ?? null;
        setCurrentUser((prev) => (prev?.id === nextUser?.id ? prev : nextUser));
      });

      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event, session) => {
        const nextUser = session?.user ?? null;
        setCurrentUser((prev) => (prev?.id === nextUser?.id ? prev : nextUser));
      });

      return () => {
        subscription.unsubscribe();
      };
    }
  }, []);

  const myIndex = currentUser
    ? leaderboard.findIndex((item) => item.id === currentUser.id)
    : -1;
  const myRank = myIndex !== -1 ? myIndex + 1 : null;
  const myStats = myIndex !== -1 ? leaderboard[myIndex] : null;

  const top3 = leaderboard.slice(0, 3);
  const restOfLeaderboard = leaderboard.slice(3);
  const isSearching = searchQuery.trim().length > 0;
  const getProfileHref = (targetId: string) =>
    currentUser?.id && targetId === currentUser.id ? "/profile" : `/profile/${targetId}`;

  const filteredSearchResults = useMemo(() => {
    if (!isSearching) return [];
    return leaderboard
      .map((item, idx) => ({ item, rank: idx + 1 }))
      .filter(({ item }) => {
        const name = getPublicDisplayName(item);
        return (
          matchesVietnameseSearch(name, searchQuery) ||
          matchesVietnameseSearch(item.guild_name, searchQuery)
        );
      });
  }, [leaderboard, searchQuery, isSearching]);

  return (
    <main className="flex-1 w-full bg-[#F4F6F9] dark:bg-[#0B0E14] transition-colors duration-150 relative">
      <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-24 md:pb-12 space-y-4 sm:space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 pb-4 border-b border-[#E2E8F0] dark:border-white/[0.08]">
          <div className="min-w-0">
            <div className="flex items-start sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-500 border border-amber-500/30">
                  <Trophy className="h-4 w-4" />
                </span>
                <h1 className="text-base sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white uppercase leading-tight">
                  {t("leaderboard_title", "Bảng Xếp Hạng Chiến Lược Gia")}
                </h1>
              </div>

              {/* Nút làm mới gọn cùng hàng tiêu đề trên Mobile (< sm) */}
              <button
                type="button"
                onClick={fetchLeaderboard}
                disabled={isLoading}
                className="sm:hidden min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition active:scale-95 disabled:opacity-60 shrink-0"
                title={isVi ? "Làm mới bảng xếp hạng" : "Refresh leaderboard"}
                aria-label={isVi ? "Làm mới bảng xếp hạng" : "Refresh leaderboard"}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin text-cyan-500" : ""}`} />
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {isVi
                ? "Vinh danh các thành viên đóng góp nhiều giải pháp giải mã tháp thủ xuất sắc nhất"
                : "Honoring top tacticians contributing the best counter solutions"}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto shrink-0">
            <button
              type="button"
              onClick={() => setScoringModalOpen(true)}
              className="min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition active:scale-95 whitespace-nowrap"
            >
              <Info className="h-3.5 w-3.5 text-cyan-500 shrink-0" />
              <span>{isVi ? "Cách tính điểm" : "Scoring Rules"}</span>
            </button>

            <button
              type="button"
              onClick={fetchLeaderboard}
              disabled={isLoading}
              className="hidden sm:inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition active:scale-95 disabled:opacity-60 whitespace-nowrap"
              title={isVi ? "Làm mới bảng xếp hạng" : "Refresh leaderboard"}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin text-cyan-500" : ""}`} />
              <span>{isVi ? "Làm mới" : "Refresh"}</span>
            </button>

            <Link
              href="/"
              className="min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-600 active:scale-95 px-3 sm:px-4 py-2 text-xs font-bold text-white shadow-xs transition whitespace-nowrap"
            >
              <span>{isVi ? "Đóng góp giải pháp" : "Contribute"}</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" />
            </Link>
          </div>
        </div>

        {/* My Rank Banner (Chỉ hiện từ sm trở lên sau khi tải xong dữ liệu) */}
        {currentUser && !isLoading && (
          <div className="hidden sm:flex rounded-xl border border-cyan-500/30 bg-cyan-500/5 dark:bg-cyan-950/20 p-3 sm:px-4 flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 font-bold border border-cyan-500/30">
                <Trophy className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                {myRank ? (
                  <span className="text-slate-700 dark:text-slate-200">
                    {isVi ? "Vị trí của bạn: " : "Your Rank: "}
                    <strong className="text-cyan-600 dark:text-cyan-400 font-black">
                      {isVi ? `Hạng #${myRank}` : `#${myRank}`}
                    </strong>{" "}
                    / {isVi ? `Tổng ${leaderboard.length} chiến lược gia` : `${leaderboard.length} tacticians`} •{" "}
                    <strong className="text-slate-900 dark:text-white font-bold">
                      {myStats?.total_points || 0} {isVi ? "điểm" : "pts"}
                    </strong>{" "}
                    (
                    <span
                      className={`inline-block px-1.5 py-0.2 rounded text-[10px] font-bold border ${getUserRankBadgeClass(
                        myStats?.total_points || 0,
                        myStats?.custom_title
                      )}`}
                    >
                      {getUserRankTitle(
                        myStats?.total_points || 0,
                        myStats?.custom_title
                      )}
                    </span>
                    )
                  </span>
                ) : (
                  <span className="text-slate-500 dark:text-slate-400">
                    {isVi ? "Vị trí của bạn: " : "Your Rank: "}
                    <strong className="text-slate-700 dark:text-slate-300">
                      {isVi ? "Chưa xếp hạng (0 điểm)" : "Unranked (0 pts)"}
                    </strong>{" "}
                    • {isVi
                      ? "Hãy đóng góp giải pháp đầu tiên để ghi danh vào bảng vàng!"
                      : "Contribute your first counter strategy to enter the leaderboard!"}
                  </span>
                )}
              </div>
            </div>

            <Link
              href="/profile"
              className="shrink-0 text-xs font-bold text-cyan-600 dark:text-cyan-400 hover:underline flex items-center gap-1"
            >
              <span>{t("nav_profile", "Hồ sơ cá nhân")}</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        )}

        {/* Thanh Tìm Kiếm Chiến Lược Gia (Tiếng Việt thông minh không dấu) */}
        <div className="relative w-full">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              isVi
                ? "Tìm chiến lược gia theo Tên In-Game (IGN) hoặc Guild..."
                : "Search tacticians by In-Game Name (IGN) or Guild..."
            }
            className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-10 pr-16 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 outline-none transition focus:border-cyan-500 dark:focus:border-cyan-400"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-3 top-2.5 text-xs font-semibold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              {isVi ? "Xóa" : "Clear"}
            </button>
          )}
        </div>

        {/* Loading State */}
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-16 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <Loader2 className="h-7 w-7 animate-spin text-cyan-500 mb-2" />
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isVi
                ? "Đang đồng bộ dữ liệu bảng xếp hạng từ Supabase..."
                : "Syncing leaderboard data..."}
            </p>
          </div>
        ) : leaderboard.length === 0 ? (
          /* Empty State */
          <div className="text-center py-12 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="w-12 h-12 rounded-full bg-amber-500/10 text-amber-500 flex items-center justify-center mx-auto ring-1 ring-amber-500/20">
              <Trophy className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              {isVi
                ? "Chưa có dữ liệu xếp hạng chiến lược gia."
                : "No leaderboard rankings yet."}
            </p>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              {isVi
                ? "Hãy đến Bàn Chiến Thuật và đóng góp giải pháp counter đầu tiên để ghi danh vào bảng vàng vinh danh!"
                : "Visit the Tactical Board and share your first counter strategy to climb the leaderboard!"}
            </p>
            <Link
              href="/"
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-600 active:scale-95 px-4 py-2 text-xs font-bold text-white shadow-xs transition mt-2"
            >
              <span>{isVi ? "Đến Bàn Chiến Thuật" : "Open Tactical Board"}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ) : isSearching ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Search className="h-4 w-4 text-cyan-500" />
                {isVi
                  ? `Kết quả tìm kiếm (${filteredSearchResults.length})`
                  : `Search Results (${filteredSearchResults.length})`}
              </h2>
            </div>

            {filteredSearchResults.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                {isVi
                  ? `Không tìm thấy chiến lược gia nào khớp với "${searchQuery}".`
                  : `No tacticians found matching "${searchQuery}".`}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredSearchResults.map(({ item, rank }) => {
                  const rankTitle = getUserRankTitle(item.total_points, item.custom_title);
                  const rankBadgeClass = getUserRankBadgeClass(item.total_points, item.custom_title);
                  const supporterBadge = getSupporterBadge(item.total_donated || 0);
                  return (
                    <Link
                      key={item.id}
                      href={getProfileHref(item.id)}
                      className="p-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-bold text-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          #{rank}
                        </span>
                        <DecoratedAvatar
                          src={getUserAvatar(item)}
                          alt={getPublicDisplayName(item)}
                          size="md"
                          rank={rank}
                          totalDonated={item.total_donated || 0}
                          points={item.total_points}
                        />
                        <div className="min-w-0">
                          <div
                            className={`font-bold text-xs truncate ${
                              supporterBadge?.tier === "diamond"
                                ? "ark-text-shine-diamond font-black"
                                : rank === 1 || supporterBadge
                                ? "ark-text-shine font-black"
                                : "text-slate-900 dark:text-white"
                            }`}
                          >
                            {getPublicDisplayName(item)}
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                            <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold border ${rankBadgeClass}`}>
                              {rankTitle}
                            </span>
                            {supporterBadge && (
                              <SupporterBadgePill
                                tier={supporterBadge.tier}
                                label={supporterBadge.label}
                                compact
                              />
                            )}
                            {item.guild_name && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                [{item.guild_name}]
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-black text-sm text-slate-900 dark:text-white">
                          {item.total_points}{" "}
                          <span className="text-[10px] font-normal text-slate-400">
                            {isVi ? "đ" : "pts"}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400">
                          <span className="text-cyan-600 dark:text-cyan-400 font-bold">
                            {item.total_counters}
                          </span>{" "}
                          {isVi ? "giải pháp" : "solutions"} • {item.total_upvotes} 👍
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Top 3 Section */}
            {top3.length > 0 && (
              <>
                {/* 1. Mobile Podium View (< md: 1 Hàng Ngang dạng bục 2 - 1 - 3) */}
                <div className="md:hidden flex items-end justify-center gap-2 pt-6 pb-2">
                  {/* Rank 2 (Bên trái) */}
                  {top3[1] && (
                    <Link
                      href={getProfileHref(top3[1].id)}
                      className="ark-border-flow-silver flex-1 max-w-[115px] rounded-xl p-[1.5px] transition active:scale-[0.98]"
                    >
                      <div className="ark-card-shimmer relative z-10 h-full rounded-[10.5px] bg-gradient-to-b from-cyan-50/75 via-white to-slate-50 dark:from-slate-900 dark:via-slate-900 dark:to-cyan-950/20 p-2.5 pt-5 flex flex-col items-center text-center">
                        <div className="relative mb-2.5">
                          <DecoratedAvatar
                            src={getUserAvatar(top3[1])}
                            alt={getPublicDisplayName(top3[1])}
                            size="md"
                            rank={2}
                            totalDonated={top3[1].total_donated || 0}
                            points={top3[1].total_points}
                          />
                          <span className="absolute -bottom-1.5 -right-1.5 z-30 flex h-4 w-4 items-center justify-center rounded-full bg-slate-500 text-[10px] font-black text-white shadow-xs">
                            2
                          </span>
                        </div>
                        <div className="w-full">
                          <div
                            className={`font-bold text-[11px] truncate ${
                              getSupporterBadge(top3[1].total_donated || 0)?.tier === "diamond"
                                ? "ark-text-shine-diamond font-black"
                                : (top3[1].total_donated || 0) > 0
                                ? "ark-text-shine font-black"
                                : "text-slate-900 dark:text-white"
                            }`}
                          >
                            {getPublicDisplayName(top3[1])}
                          </div>
                          {top3[1].guild_name && (
                            <div className="text-[10px] text-cyan-600 dark:text-cyan-400 truncate">
                              [{top3[1].guild_name}]
                            </div>
                          )}
                          <div className="mt-1 flex flex-col items-center gap-0.5">
                            <span
                              className={`inline-block px-1 py-0.2 rounded text-[8px] font-bold border truncate max-w-full ${getUserRankBadgeClass(
                                top3[1].total_points,
                                top3[1].custom_title
                              )}`}
                            >
                              {getUserRankTitle(
                                top3[1].total_points,
                                top3[1].custom_title
                              )}
                            </span>
                            {getSupporterBadge(top3[1].total_donated || 0) && (
                              <SupporterBadgePill
                                tier={getSupporterBadge(top3[1].total_donated || 0)!.tier}
                                label={getSupporterBadge(top3[1].total_donated || 0)!.label}
                                compact
                              />
                            )}
                          </div>
                          <div className="mt-1 text-xs font-black text-slate-700 dark:text-slate-300">
                            {top3[1].total_points}{" "}
                            <span className="text-[9px] font-normal text-slate-400">
                              {isVi ? "đ" : "pts"}
                            </span>
                          </div>
                        </div>
                      </div>
                    </Link>
                  )}

                  {/* Rank 1 (Ở giữa - Nhô cao hơn với viền sáng chạy vòng quanh + Foil Shimmer) */}
                  {top3[0] && (
                    <Link
                      href={getProfileHref(top3[0].id)}
                      className="ark-border-flow flex-1 max-w-[132px] -translate-y-2 rounded-xl p-[2px] shadow-sm transition active:scale-[0.98]"
                    >
                      <div className="ark-card-shimmer relative z-10 h-full rounded-[10px] bg-gradient-to-b from-amber-50 via-white to-orange-50/70 dark:from-slate-900 dark:via-slate-900 dark:to-amber-950/30 p-2.5 pt-6 flex flex-col items-center text-center">
                        <div className="relative z-10 mb-3 mt-1">
                          <DecoratedAvatar
                            src={getUserAvatar(top3[0])}
                            alt={getPublicDisplayName(top3[0])}
                            size="lg"
                            rank={1}
                            totalDonated={top3[0].total_donated || 0}
                            points={top3[0].total_points}
                          />
                          <span className="absolute -bottom-1.5 -right-1.5 z-30 flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-r from-amber-500 to-orange-500 text-[11px] font-black text-white shadow-xs">
                            1
                          </span>
                        </div>
                        <div className="w-full relative z-10">
                          <div
                            className={`font-black text-xs truncate ${
                              getSupporterBadge(top3[0].total_donated || 0)?.tier === "diamond"
                                ? "ark-text-shine-diamond"
                                : "ark-text-shine"
                            }`}
                          >
                            {getPublicDisplayName(top3[0])}
                          </div>
                          {top3[0].guild_name && (
                            <div className="text-[10px] text-cyan-600 dark:text-cyan-400 font-semibold truncate">
                              [{top3[0].guild_name}]
                            </div>
                          )}
                          <div className="mt-1 flex flex-col items-center gap-0.5">
                            <span
                              className={`inline-block px-1.5 py-0.2 rounded text-[8.5px] font-bold border truncate max-w-full ${getUserRankBadgeClass(
                                top3[0].total_points,
                                top3[0].custom_title
                              )}`}
                            >
                              {getUserRankTitle(
                                top3[0].total_points,
                                top3[0].custom_title
                              )}
                            </span>
                            {getSupporterBadge(top3[0].total_donated || 0) && (
                              <SupporterBadgePill
                                tier={getSupporterBadge(top3[0].total_donated || 0)!.tier}
                                label={getSupporterBadge(top3[0].total_donated || 0)!.label}
                                compact
                              />
                            )}
                          </div>
                          <div className="mt-1 text-sm font-black text-amber-600 dark:text-amber-400">
                            {top3[0].total_points}{" "}
                            <span className="text-[10px] font-normal text-slate-400">
                              {isVi ? "đ" : "pts"}
                            </span>
                          </div>
                        </div>
                      </div>
                    </Link>
                  )}

                  {/* Rank 3 (Bên phải) */}
                  {top3[2] && (
                    <Link
                      href={getProfileHref(top3[2].id)}
                      className="ark-border-flow-bronze flex-1 max-w-[115px] rounded-xl p-[1.5px] transition active:scale-[0.98]"
                    >
                      <div className="ark-card-shimmer relative z-10 h-full rounded-[10.5px] bg-gradient-to-b from-amber-50/60 via-white to-orange-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-amber-950/20 p-2.5 pt-5 flex flex-col items-center text-center">
                        <div className="relative mb-2.5">
                          <DecoratedAvatar
                            src={getUserAvatar(top3[2])}
                            alt={getPublicDisplayName(top3[2])}
                            size="md"
                            rank={3}
                            totalDonated={top3[2].total_donated || 0}
                            points={top3[2].total_points}
                          />
                          <span className="absolute -bottom-1.5 -right-1.5 z-30 flex h-4 w-4 items-center justify-center rounded-full bg-amber-700 text-[10px] font-black text-white shadow-xs">
                            3
                          </span>
                        </div>
                        <div className="w-full">
                          <div
                            className={`font-bold text-[11px] truncate ${
                              getSupporterBadge(top3[2].total_donated || 0)?.tier === "diamond"
                                ? "ark-text-shine-diamond font-black"
                                : (top3[2].total_donated || 0) > 0
                                ? "ark-text-shine font-black"
                                : "text-slate-900 dark:text-white"
                            }`}
                          >
                            {getPublicDisplayName(top3[2])}
                          </div>
                          {top3[2].guild_name && (
                            <div className="text-[10px] text-cyan-600 dark:text-cyan-400 truncate">
                              [{top3[2].guild_name}]
                            </div>
                          )}
                          <div className="mt-1 flex flex-col items-center gap-0.5">
                            <span
                              className={`inline-block px-1 py-0.2 rounded text-[8px] font-bold border truncate max-w-full ${getUserRankBadgeClass(
                                top3[2].total_points,
                                top3[2].custom_title
                              )}`}
                            >
                              {getUserRankTitle(
                                top3[2].total_points,
                                top3[2].custom_title
                              )}
                            </span>
                            {getSupporterBadge(top3[2].total_donated || 0) && (
                              <SupporterBadgePill
                                tier={getSupporterBadge(top3[2].total_donated || 0)!.tier}
                                label={getSupporterBadge(top3[2].total_donated || 0)!.label}
                                compact
                              />
                            )}
                          </div>
                          <div className="mt-1 text-xs font-black text-amber-700 dark:text-amber-500">
                            {top3[2].total_points}{" "}
                            <span className="text-[9px] font-normal text-slate-400">
                              {isVi ? "đ" : "pts"}
                            </span>
                          </div>
                        </div>
                      </div>
                    </Link>
                  )}
                </div>

                {/* 2. Desktop Horizontal Top 3 Cards (md:grid-cols-3) */}
                <div className="hidden md:grid md:grid-cols-3 gap-5 pt-2">
                  {top3.map((item, index) => {
                    const rank = index + 1;
                    const isFirst = rank === 1;
                    const isSecond = rank === 2;
                    const rankNumberWatermark = `0${rank}`;
                    const rankMedal = rank === 1 ? "🥇" : rank === 2 ? "🥈" : "🥉";
                    const rankBadge = isFirst
                      ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40"
                      : isSecond
                      ? "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-400/40"
                      : "bg-amber-700/15 text-amber-800 dark:text-amber-400 border-amber-700/35";

                    const rankTitle = getUserRankTitle(item.total_points, item.custom_title);
                    const rankBadgeClass = getUserRankBadgeClass(item.total_points, item.custom_title);
                    const supporterBadge = getSupporterBadge(item.total_donated || 0);
                    const borderFlowClass = isFirst
                      ? "ark-border-flow p-[2px] shadow-sm"
                      : isSecond
                      ? "ark-border-flow-silver p-[1.5px] shadow-xs"
                      : "ark-border-flow-bronze p-[1.5px] shadow-xs";
                    const innerBgClass = isFirst
                      ? "rounded-[10px] bg-gradient-to-br from-amber-50/90 via-white to-orange-50/55 dark:from-slate-900 dark:via-slate-900 dark:to-amber-950/30"
                      : isSecond
                      ? "rounded-[10.5px] bg-gradient-to-br from-sky-50/70 via-white to-slate-50 dark:from-slate-900 dark:via-slate-900 dark:to-sky-950/20"
                      : "rounded-[10.5px] bg-gradient-to-br from-amber-50/55 via-white to-orange-50/35 dark:from-slate-900 dark:via-slate-900 dark:to-amber-950/20";

                    return (
                      <div key={item.id} className={`${borderFlowClass} rounded-xl`}>
                        <div
                          className={`ark-card-shimmer relative z-10 h-full p-5 flex flex-col justify-between ${innerBgClass}`}
                        >
                          {/* Số thứ hạng chìm cỡ lớn góc phải thẻ (01, 02, 03) */}
                          <span
                            aria-hidden="true"
                            className={`pointer-events-none select-none absolute top-2 right-3.5 text-5xl font-black tracking-tighter leading-none z-0 ${
                              isFirst
                                ? "text-amber-500/15 dark:text-amber-400/12"
                                : isSecond
                                ? "text-sky-500/15 dark:text-sky-400/12"
                                : "text-amber-700/15 dark:text-amber-500/12"
                            }`}
                          >
                            {rankNumberWatermark}
                          </span>

                          <div className="relative z-10">
                            {/* Top Rank Badge + Realm + Supporter */}
                            <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${rankBadge}`}
                              >
                                <span>{rankMedal}</span>
                                <span>{isVi ? `Hạng #${rank}` : `Rank #${rank}`}</span>
                              </span>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {supporterBadge && (
                                  <SupporterBadgePill
                                    tier={supporterBadge.tier}
                                    label={supporterBadge.label}
                                  />
                                )}
                                <span
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${rankBadgeClass}`}
                                >
                                  {rankTitle}
                                </span>
                              </div>
                            </div>

                            {/* User Profile (chừa đủ đệm cho khung 45° + vương miện) */}
                            <Link
                              href={getProfileHref(item.id)}
                              className="flex items-center gap-5 pt-3 pb-2 pl-2 pr-1 mb-3 group hover:opacity-90 transition"
                            >
                              <div className="shrink-0">
                                <DecoratedAvatar
                                  src={getUserAvatar(item)}
                                  alt={getPublicDisplayName(item)}
                                  size="lg"
                                  rank={rank}
                                  totalDonated={item.total_donated || 0}
                                  points={item.total_points}
                                />
                              </div>

                              <div className="min-w-0 flex-1">
                                <h3
                                  className={`text-sm sm:text-base font-bold truncate transition-colors ${
                                    supporterBadge?.tier === "diamond"
                                      ? "ark-text-shine-diamond font-black"
                                      : isFirst || supporterBadge
                                      ? "ark-text-shine font-black"
                                      : "text-slate-900 dark:text-white group-hover:text-cyan-500"
                                  }`}
                                >
                                  {getPublicDisplayName(item)}
                                </h3>
                                {item.guild_name ? (
                                  <span className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                    [{item.guild_name}]
                                  </span>
                                ) : (
                                  <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                                    {isVi ? "Chiến lược gia" : "Tactician"}
                                  </p>
                                )}
                              </div>
                            </Link>
                          </div>

                          {/* Stats Grid */}
                          <div className="relative z-10 grid grid-cols-3 gap-2 pt-3 border-t border-slate-200/70 dark:border-slate-800 text-center text-xs">
                            <div className="p-2 rounded-xl bg-slate-50/90 dark:bg-slate-800/60">
                              <span className="text-slate-400 block text-[10px]">
                                {isVi ? "Giải pháp" : "Solutions"}
                              </span>
                              <span className="font-bold text-cyan-600 dark:text-cyan-400 text-sm">
                                {item.total_counters}
                              </span>
                            </div>
                            <div className="p-2 rounded-xl bg-slate-50/90 dark:bg-slate-800/60">
                              <span className="text-slate-400 block text-[10px]">
                                {isVi ? "Lượt thích" : "Votes"}
                              </span>
                              <span className="font-bold text-amber-500 text-sm">
                                {item.total_upvotes} 👍
                              </span>
                            </div>
                            <div className="p-2 rounded-xl bg-slate-50/90 dark:bg-slate-800/60">
                              <span className="text-slate-400 block text-[10px]">
                                {isVi ? "Tổng điểm" : "Points"}
                              </span>
                              <span
                                className={`font-black text-sm ${
                                  isFirst
                                    ? "text-amber-600 dark:text-amber-400"
                                    : "text-slate-900 dark:text-white"
                                }`}
                              >
                                {item.total_points}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {/* Bảng Tổng Sắp: Chỉ render từ Hạng #4 trở đi */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-cyan-500" />
                  {isVi ? "Bảng Xếp Hạng Toàn Server" : "Server Leaderboard"}
                </h2>
                <span className="text-xs text-slate-400 hidden sm:inline">
                  {isVi ? "Tự động cập nhật theo số liệu thực chiến" : "Updated automatically"}
                </span>
              </div>

              {restOfLeaderboard.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  {isVi
                    ? "Chưa có thêm chiến lược gia từ hạng #4 trở đi. Hãy đóng góp thêm giải pháp trên Bàn Chiến Thuật để ghi danh!"
                    : "No additional tacticians below Top 3 yet."}
                </div>
              ) : (
                <>
                  {/* Desktop Table (hidden on mobile) */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50/80 dark:bg-slate-800/40 text-slate-400 uppercase tracking-wider font-semibold border-b border-slate-100 dark:border-slate-800">
                        <tr>
                          <th className="py-3 px-4 w-16 text-center">{isVi ? "Thứ hạng" : "Rank"}</th>
                          <th className="py-3 px-4">{isVi ? "Chiến lược gia" : "Tactician"}</th>
                          <th className="py-3 px-4">Guild</th>
                          <th className="py-3 px-4">{isVi ? "Cảnh giới" : "Title"}</th>
                          <th className="py-3 px-4 text-center">{isVi ? "Số giải pháp" : "Solutions"}</th>
                          <th className="py-3 px-4 text-center">{isVi ? "Tổng Vote" : "Votes"}</th>
                          <th className="py-3 px-4 text-right">{isVi ? "Tổng điểm" : "Points"}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {restOfLeaderboard.map((item, idx) => {
                          const rank = idx + 4;
                          const rankTitle = getUserRankTitle(item.total_points, item.custom_title);
                          const rankBadgeClass = getUserRankBadgeClass(item.total_points, item.custom_title);
                          const supporterBadge = getSupporterBadge(item.total_donated || 0);

                          return (
                            <tr
                              key={item.id}
                              className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors"
                            >
                              {/* Rank */}
                              <td className="py-3.5 px-4 text-center">
                                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full font-bold text-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                  {rank}
                                </span>
                              </td>

                              {/* Contributor Profile */}
                              <td className="py-3.5 px-4">
                                <Link
                                  href={getProfileHref(item.id)}
                                  className="flex items-center gap-2.5 group hover:opacity-85 transition"
                                >
                                  <DecoratedAvatar
                                    src={getUserAvatar(item)}
                                    alt={getPublicDisplayName(item)}
                                    size="sm"
                                    rank={rank}
                                    totalDonated={item.total_donated || 0}
                                    points={item.total_points}
                                  />
                                  <div className="min-w-0 flex items-center gap-1.5 flex-wrap">
                                    <div
                                      className={`font-bold truncate transition-colors ${
                                        supporterBadge?.tier === "diamond"
                                          ? "ark-text-shine-diamond font-black"
                                          : supporterBadge
                                          ? "ark-text-shine font-black"
                                          : "text-slate-900 dark:text-white group-hover:text-cyan-500"
                                      }`}
                                    >
                                      {getPublicDisplayName(item)}
                                    </div>
                                    {supporterBadge && (
                                      <SupporterBadgePill
                                        tier={supporterBadge.tier}
                                        label={supporterBadge.label}
                                        compact
                                      />
                                    )}
                                  </div>
                                </Link>
                              </td>

                              {/* Guild */}
                              <td className="py-3.5 px-4">
                                {item.guild_name ? (
                                  <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                    {item.guild_name}
                                  </span>
                                ) : (
                                  <span className="text-slate-400 italic text-[11px]">
                                    {isVi ? "Chưa vào Guild" : "No Guild"}
                                  </span>
                                )}
                              </td>

                              {/* Cảnh giới */}
                              <td className="py-3.5 px-4">
                                <span
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${rankBadgeClass}`}
                                >
                                  {rankTitle}
                                </span>
                              </td>

                              {/* Solutions */}
                              <td className="py-3.5 px-4 text-center font-bold text-cyan-600 dark:text-cyan-400">
                                {item.total_counters}
                              </td>

                              {/* Upvotes */}
                              <td className="py-3.5 px-4 text-center font-bold text-amber-500">
                                {item.total_upvotes}
                              </td>

                              {/* Total Points */}
                              <td className="py-3.5 px-4 text-right font-black text-slate-900 dark:text-white">
                                {item.total_points}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Stacked Cards (block md:hidden) */}
                  <div className="block md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                    {restOfLeaderboard.map((item, idx) => {
                      const rank = idx + 4;
                      const rankTitle = getUserRankTitle(item.total_points, item.custom_title);
                      const rankBadgeClass = getUserRankBadgeClass(item.total_points, item.custom_title);
                      const supporterBadge = getSupporterBadge(item.total_donated || 0);

                      return (
                        <Link
                          key={item.id}
                          href={getProfileHref(item.id)}
                          className="p-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors"
                        >
                          {/* Left: Rank + Avatar + Name/IGN + Badges */}
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-bold text-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                              {rank}
                            </span>

                            <DecoratedAvatar
                              src={getUserAvatar(item)}
                              alt={getPublicDisplayName(item)}
                              size="md"
                              rank={rank}
                              totalDonated={item.total_donated || 0}
                              points={item.total_points}
                            />

                            <div className="min-w-0">
                              <div
                                className={`font-bold text-xs truncate ${
                                  supporterBadge?.tier === "diamond"
                                    ? "ark-text-shine-diamond font-black"
                                    : supporterBadge
                                    ? "ark-text-shine font-black"
                                    : "text-slate-900 dark:text-white"
                                }`}
                              >
                                {getPublicDisplayName(item)}
                              </div>
                              <div className="flex items-center gap-1.5 mt-0.5 whitespace-nowrap overflow-x-auto">
                                <span
                                  className={`px-1.5 py-0.2 rounded text-[9px] font-bold border ${rankBadgeClass} shrink-0`}
                                >
                                  {rankTitle}
                                </span>
                                {supporterBadge && (
                                  <SupporterBadgePill
                                    tier={supporterBadge.tier}
                                    label={supporterBadge.label}
                                    compact
                                  />
                                )}
                                {item.guild_name && (
                                  <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shrink-0">
                                    [{item.guild_name}]
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Right: Points & Counters */}
                          <div className="text-right shrink-0">
                            <div className="font-black text-sm text-slate-900 dark:text-white">
                              {item.total_points}{" "}
                              <span className="text-[10px] font-normal text-slate-400">
                                {isVi ? "đ" : "pts"}
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-400">
                              <span className="text-cyan-600 dark:text-cyan-400 font-bold">
                                {item.total_counters}
                              </span>{" "}
                              {isVi ? "giải pháp" : "solutions"}
                            </div>
                            <div className="text-[10px] text-amber-500 font-bold">
                              {item.total_upvotes} 👍
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </>
        )}
      </div>

      {/* Sticky Bottom My Rank Bar (Đẩy cao hơn thanh Bottom Nav Mobile 60px để không che nhau) */}
      {currentUser && !isLoading && (
        <div className="sticky bottom-[68px] z-30 mx-auto max-w-2xl px-3 pointer-events-none md:hidden">
          <div className="rounded-xl border border-cyan-500/35 bg-white/95 dark:bg-[#131822]/95 shadow-lg backdrop-blur-md p-2.5 px-3.5 flex items-center justify-between gap-3 text-xs pointer-events-auto">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-cyan-600 text-white font-black text-xs">
                {myRank ? `#${myRank}` : "—"}
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900 dark:text-white truncate">
                    {myRank
                      ? isVi
                        ? `Thứ hạng #${myRank}`
                        : `Rank #${myRank}`
                      : isVi
                      ? "Bạn chưa được xếp hạng"
                      : "Unranked"}
                  </span>
                  {myRank && (
                    <span
                      className={`px-1.5 py-0.2 rounded text-[9px] font-bold border shrink-0 ${getUserRankBadgeClass(
                        myStats?.total_points || 0,
                        myStats?.custom_title
                      )}`}
                    >
                      {getUserRankTitle(
                        myStats?.total_points || 0,
                        myStats?.custom_title
                      )}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {myStats
                    ? isVi
                      ? `${myStats.total_points} điểm tích lũy • ${myStats.total_counters} giải pháp`
                      : `${myStats.total_points} total pts • ${myStats.total_counters} solutions`
                    : isVi
                    ? "Đóng góp giải pháp trên Bàn Chiến Thuật để ghi danh"
                    : "Contribute a strategy on the Tactical Board to rank"}
                </div>
              </div>
            </div>

            <Link
              href={myRank ? "/profile" : "/"}
              className="min-h-[36px] inline-flex items-center shrink-0 rounded-xl bg-cyan-500 hover:bg-cyan-600 active:scale-95 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition"
            >
              {myRank
                ? isVi
                  ? "Xem hồ sơ"
                  : "View Profile"
                : isVi
                ? "Đóng góp ngay"
                : "Contribute"}
            </Link>
          </div>
        </div>
      )}

      {/* Nút cuộn nhanh lên đầu trang (đẩy cao hơn thanh Bottom Nav & thanh sticky cá nhân trên Mobile) */}
      <BackToTopButton
        bottomClassName={
          currentUser && !isLoading
            ? "bottom-[138px] right-3 md:bottom-6 md:right-6"
            : "bottom-20 right-3 md:bottom-6 md:right-6"
        }
      />
      <ScoringRulesModal
        isOpen={scoringModalOpen}
        onClose={() => setScoringModalOpen(false)}
      />
    </main>
  );
}
