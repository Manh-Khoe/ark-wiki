"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  supabase,
  isSupabaseConfigured,
  ContributorLeaderboardItem,
  AuthorProfile,
  getUserRankTitle,
  getUserRankBadgeClass,
  getUserRankInfo,
  reconstructTeamFromMembers,
  TeamMemberRecord,
  getTacticalTag,
  getPublicDisplayName,
  getUserAvatar,
  calculateContributorPoints,
  getSupporterBadge,
  formatShortCharName,
} from "@/utils/supabase";
import { findCharacterByName, SlotCharacter } from "@/data/mockCharacters";
import CharacterCard from "@/components/matchup/CharacterCard";
import BackButton from "@/components/ui/BackButton";
import PlayerIdBadge from "@/components/ui/PlayerIdBadge";
import DecoratedAvatar, { SupporterBadgePill } from "@/components/DecoratedAvatar";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  User as UserIcon,
  ThumbsUp,
  Share2,
  Calendar,
  Award,
  Sparkles,
  Shield,
  Swords,
  Loader2,
  Quote,
  Clock,
  ArrowRight,
  AlertCircle,
  HelpCircle,
} from "lucide-react";

interface CounterWithMatchup {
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

export default function PublicProfilePage() {
  const params = useParams();
  const userId = params?.id as string;
  const { language, t } = useLanguage();
  const isVi = language === "vi";

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<AuthorProfile | null>(null);
  const [stats, setStats] = useState<ContributorLeaderboardItem | null>(null);
  const [counters, setCounters] = useState<CounterWithMatchup[]>([]);
  const [totalDonated, setTotalDonated] = useState<number>(0);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!userId || !isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    async function loadPublicProfile() {
      try {
        setLoading(true);

        // 1. Lấy thông tin từ SQL View contributor_leaderboard
        const { data: lbData } = await supabase
          .from("contributor_leaderboard")
          .select("*")
          .eq("id", userId)
          .maybeSingle();

        // 2. Lấy thông tin từ profiles (dự phòng và lấy bio, player_id)
        const { data: profData } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", userId)
          .maybeSingle();

        if (!lbData && !profData) {
          setNotFound(true);
          setLoading(false);
          return;
        }

        if (lbData) {
          setStats(lbData);
        }

        if (profData) {
          setProfile(profData);
        } else if (lbData) {
          setProfile({
            id: lbData.id,
            display_name: lbData.display_name,
            avatar_url: lbData.avatar_url,
            ingame_name: lbData.ingame_name,
            guild_name: lbData.guild_name,
            player_id: lbData.player_id,
            bio: lbData.bio,
            custom_title: lbData.custom_title,
          });
        }

        // 2b. Truy vấn tổng tiền donate đã xác minh của thành viên này
        const { data: userDonations } = await supabase
          .from("donations")
          .select("amount")
          .eq("user_id", userId)
          .eq("is_verified", true);

        const donatedSum = (userDonations || []).reduce(
          (acc: number, row: any) => acc + Number(row.amount || 0),
          0
        );
        setTotalDonated(donatedSum || Number(lbData?.total_donated || 0));

        // 3. Lấy danh sách giải pháp counter đã đóng góp bởi user này
        const { data: rawCounters } = await supabase
          .from("counters")
          .select("*, matchups(id, mode, season_id)")
          .eq("author_id", userId)
          .order("created_at", { ascending: false });

        if (rawCounters && rawCounters.length > 0) {
          const parentIds = Array.from(
            new Set([
              ...rawCounters.map((c) => c.id),
              ...rawCounters.map((c) => c.matchup_id).filter(Boolean),
            ])
          );

          // Truy vấn các tướng trong team_members
          const { data: membersData } = await supabase
            .from("team_members")
            .select("*")
            .in("parent_id", parentIds);

          const members = (membersData as TeamMemberRecord[]) || [];

          const enriched: CounterWithMatchup[] = rawCounters.map((c) => {
            const defMembers = members.filter(
              (m) => m.parent_id === c.matchup_id && m.team_type === "defense"
            );
            const offMembers = members.filter(
              (m) => m.parent_id === c.id && m.team_type === "offense"
            );

            return {
              id: c.id,
              matchup_id: c.matchup_id,
              author_id: c.author_id,
              note: c.note,
              votes: c.votes || 0,
              tags: c.tags || [],
              created_at: c.created_at,
              matchup: c.matchups,
              defenseTeam: reconstructTeamFromMembers(defMembers),
              counterTeam: reconstructTeamFromMembers(offMembers),
            };
          });

          setCounters(enriched);
        }
      } catch (err) {
        console.error("Lỗi khi tải hồ sơ công khai:", err);
      } finally {
        setLoading(false);
      }
    }

    loadPublicProfile();
  }, [userId]);

  const ingameName = profile?.ingame_name || stats?.ingame_name || null;
  const publicDisplayName = getPublicDisplayName({
    id: userId,
    ingame_name: ingameName,
  });
  const avatarUrl = getUserAvatar(profile) || getUserAvatar(stats) || "";
  const guildName = profile?.guild_name || stats?.guild_name || null;
  const playerId = profile?.player_id || stats?.player_id || null;
  const bio = profile?.bio || stats?.bio || null;
  const customTitle = profile?.custom_title || stats?.custom_title || null;

  const totalCounters = stats?.total_counters ?? counters.length;
  const totalUpvotes = stats?.total_upvotes ?? 0;
  const totalPoints = calculateContributorPoints(
    totalCounters,
    totalUpvotes,
    profile?.penalty_points ?? stats?.penalty_points ?? 0,
    totalDonated
  );
  const supporterBadge = getSupporterBadge(totalDonated);
  const rankInfo = getUserRankInfo(totalPoints, customTitle);
  const rankTitle = rankInfo.title;
  const rankBadgeClass = rankInfo.badgeClass;

  return (
    <main className="flex-1 w-full bg-slate-50 dark:bg-slate-950 transition-colors duration-150">
      <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-5">
        {/* Navigation & Header */}
        <div className="pb-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
          <div>
            <BackButton
              fallbackUrl="/leaderboard"
              label={isVi ? "Quay lại Bảng Xếp Hạng" : "Back to Leaderboard"}
            />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30">
                <UserIcon className="h-4 w-4" />
              </span>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white uppercase">
                {t("profile_public_title", "Hồ Sơ Chiến Thuật Gia")}
              </h1>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {isVi
                ? "Thông tin thành tích thực chiến và các giải pháp counter đóng góp cho cộng đồng"
                : "Performance profile and community-contributed counter strategies"}
            </p>
          </div>
        </div>

        {/* Loading State */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-16 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <Loader2 className="h-7 w-7 animate-spin text-cyan-500 mb-2" />
            <p className="text-xs text-slate-400">
              {isVi ? "Đang tải hồ sơ chiến lược gia..." : "Loading tactician profile..."}
            </p>
          </div>
        ) : notFound ? (
          /* Not Found State */
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center max-w-md mx-auto space-y-4">
            <div className="w-14 h-14 rounded-full bg-amber-500/10 text-amber-500 flex items-center justify-center mx-auto ring-1 ring-amber-500/20">
              <AlertCircle className="h-7 w-7" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {isVi ? "Không tìm thấy hồ sơ" : "Profile Not Found"}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {isVi
                  ? "Chiến lược gia này không tồn tại hoặc chưa từng đóng góp dữ liệu trên hệ thống."
                  : "This tactician does not exist or hasn't submitted any strategies yet."}
              </p>
            </div>
            <Link
              href="/leaderboard"
              className="min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-500 hover:bg-cyan-600 px-4 py-2 text-xs font-bold text-white transition active:scale-95"
            >
              <span>{isVi ? "Xem Bảng Xếp Hạng" : "View Leaderboard"}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ) : (
          <div className="space-y-4 sm:space-y-5">
            {/* Profile Overview Card */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 w-full sm:w-auto pt-1">
                  {/* Avatar */}
                  <DecoratedAvatar
                    src={avatarUrl}
                    alt={publicDisplayName}
                    size="xl"
                    totalDonated={totalDonated}
                    points={totalPoints}
                  />

                  {/* Information */}
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2
                        className={`text-base sm:text-lg font-black ${
                          supporterBadge?.tier === "diamond"
                            ? "ark-text-shine-diamond"
                            : supporterBadge
                            ? "ark-text-shine"
                            : "text-slate-900 dark:text-white"
                        }`}
                      >
                        {publicDisplayName}
                      </h2>
                      <span
                        className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold border ${rankBadgeClass}`}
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
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                          Guild: {guildName}
                        </span>
                      )}
                      {playerId && (
                        <PlayerIdBadge playerId={playerId} size="sm" />
                      )}
                    </div>

                    <div className="flex items-center gap-3 text-xs text-slate-400 mt-1 flex-wrap">
                      <span className="flex items-center gap-1 text-slate-400">
                        <Swords className="h-3 w-3 text-indigo-400" />
                        {isVi
                          ? `Đóng góp: ${totalCounters} giải pháp`
                          : `Contributions: ${totalCounters} solutions`}
                      </span>
                    </div>

                    {/* Bio quote */}
                    {bio && (
                      <p className="mt-2 text-xs text-slate-600 dark:text-slate-300 italic border-l-2 border-cyan-500/50 pl-2">
                        &quot;{bio}&quot;
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* 4 Stats Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-6 pt-6 border-t border-slate-100 dark:border-slate-800">
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40">
                  <span className="text-[11px] text-slate-400 flex items-center gap-1">
                    <Share2 className="h-3.5 w-3.5 text-cyan-500" />
                    {isVi ? "Giải pháp đã đăng" : "Submitted Solutions"}
                  </span>
                  <span className="text-lg font-black text-cyan-600 dark:text-cyan-400 mt-0.5 block">
                    {totalCounters}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40">
                  <span className="text-[11px] text-slate-400 flex items-center gap-1">
                    <ThumbsUp className="h-3.5 w-3.5 text-amber-500" />
                    {isVi ? "Lượt thích nhận được" : "Votes Received"}
                  </span>
                  <span className="text-lg font-black text-amber-500 mt-0.5 block">
                    {totalUpvotes}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40">
                  <span className="text-[11px] text-slate-400 flex items-center gap-1">
                    <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
                    {isVi ? "Tổng điểm tích lũy" : "Total Points"}
                  </span>
                  <span className="text-lg font-black text-slate-900 dark:text-white mt-0.5 block">
                    {totalPoints}{" "}
                    <span className="text-xs font-normal text-slate-400">
                      {isVi ? "điểm" : "pts"}
                    </span>
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40">
                  <span className="text-[11px] text-slate-400 flex items-center gap-1">
                    <Award className="h-3.5 w-3.5 text-emerald-500" />
                    {isVi ? "Cảnh giới hiện tại" : "Current Realm"}
                  </span>
                  <span className="text-xs font-black text-emerald-600 dark:text-emerald-400 mt-1 block">
                    {rankTitle}
                  </span>
                </div>
              </div>

              {/* Cultivation Realm Progress Bar (Thanh Tiến Độ Tu Tiên) */}
              <div className="mt-5 pt-5 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                  <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-200 flex-wrap">
                    <Sparkles className="h-4 w-4 text-cyan-500" />
                    <span>{isVi ? "Tiến Độ Đột Phá Cảnh Giới:" : "Realm Ascension Progress:"}</span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${rankBadgeClass}`}
                    >
                      {rankTitle}
                    </span>
                  </div>

                  {rankInfo.nextRankName ? (
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {isVi ? "Cảnh giới kế tiếp: " : "Next Realm: "}
                      <strong className="text-cyan-600 dark:text-cyan-400 font-bold">
                        {rankInfo.nextRankName}
                      </strong>{" "}
                      ({isVi ? "mốc " : "at "}
                      {rankInfo.nextRankPoints?.toLocaleString()}
                      {isVi ? "đ" : " pts"})
                    </span>
                  ) : (
                    <span className="text-[11px] font-black text-amber-500">
                      {isVi ? "Đỉnh phong chí cao vô thượng" : "Supreme Pinnacle Reached"}
                    </span>
                  )}
                </div>

                {/* Progress track */}
                <div className="relative w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden ring-1 ring-slate-200/50 dark:ring-slate-700/50">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-500 via-indigo-500 to-amber-500 transition-all duration-500 rounded-full"
                    style={{ width: `${rankInfo.progressPercent}%` }}
                  />
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px] text-slate-400">
                  <span>
                    {rankInfo.nextRankName ? (
                      isVi ? (
                        <>
                          Cần thêm{" "}
                          <strong className="text-cyan-600 dark:text-cyan-400 font-bold">
                            {rankInfo.pointsToNext.toLocaleString()}
                          </strong>{" "}
                          điểm để đột phá ({rankInfo.progressPercent}%)
                        </>
                      ) : (
                        <>
                          Need{" "}
                          <strong className="text-cyan-600 dark:text-cyan-400 font-bold">
                            {rankInfo.pointsToNext.toLocaleString()}
                          </strong>{" "}
                          more pts to ascend ({rankInfo.progressPercent}%)
                        </>
                      )
                    ) : (
                      <>{isVi ? "Đã đạt đại viên mãn 100%" : "Maxed out 100%"}</>
                    )}
                  </span>
                  <span className="italic text-slate-500 dark:text-slate-400">
                    {isVi
                      ? "Quy đổi điểm: 1 giải pháp = +20đ • 1 lượt thích = +100đ • 1.000đ donate = +50đ"
                      : "Scoring: 1 solution = +20 pts • 1 vote = +100 pts • 1,000 VND donated = +50 pts"}
                  </span>
                </div>
              </div>
            </div>

            {/* Contributed Counters Section */}
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800 gap-2">
                <div className="flex items-center gap-2">
                  <Swords className="h-4 w-4 text-cyan-500" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {isVi
                      ? `Chiến Thuật Khắc Chế Đã Đóng Góp (${counters.length})`
                      : `Contributed Counter Strategies (${counters.length})`}
                  </h3>
                </div>
                <span className="text-xs text-slate-400 hidden sm:inline">
                  {isVi ? "Tổng hợp từ Bàn Chiến Thuật" : "Synced from Tactical Board"}
                </span>
              </div>

              {counters.length === 0 ? (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center text-slate-400 text-xs">
                  {isVi
                    ? "Chiến lược gia này chưa công khai giải pháp counter nào."
                    : "This tactician hasn't published any counter solutions yet."}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:gap-4">
                  {counters.map((c, idx) => {
                    const mode = c.matchup?.mode || "gvg";
                    const isGvg = mode === "gvg";

                    return (
                      <div
                        key={c.id || idx}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 sm:p-4 space-y-3 hover:border-slate-300 dark:hover:border-slate-700 transition"
                      >
                        {/* Header: Mode, Date, Votes, Tags */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800 text-xs">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${
                                isGvg
                                  ? "bg-rose-500/10 text-rose-500 border border-rose-500/20"
                                  : "bg-indigo-500/10 text-indigo-400 border border-indigo-500/20"
                              }`}
                            >
                              {isGvg
                                ? isVi
                                  ? "GVG (3 Tướng)"
                                  : "GVG (3 Heroes)"
                                : isVi
                                ? "Arena (4 Tướng)"
                                : "Arena (4 Heroes)"}
                            </span>

                            {/* Tags */}
                            {c.tags && c.tags.length > 0 && (
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {c.tags.map((tId) => {
                                  const tagCfg = getTacticalTag(tId);
                                  return (
                                    <span
                                      key={tId}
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

                          <div className="flex items-center gap-3 text-slate-400 text-[11px]">
                            {c.created_at && (
                              <span className="flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {new Date(c.created_at).toLocaleDateString(
                                  isVi ? "vi-VN" : "en-US"
                                )}
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/10 px-2 py-0.5 text-amber-500 font-bold border border-amber-500/20">
                              <ThumbsUp className="h-3 w-3" />
                              {c.votes} {isVi ? "hữu ích" : "helpful"}
                            </span>
                          </div>
                        </div>

                        {/* Matchup Teams Row */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {/* Target Defense Team */}
                          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800/60 space-y-2">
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
                                    ? "Dữ liệu tướng thủ đang cập nhật"
                                    : "Defense data updating"}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Offense Counter Team */}
                          <div className="p-3.5 rounded-xl bg-cyan-50/40 dark:bg-cyan-950/20 border border-cyan-100 dark:border-cyan-900/30 space-y-2">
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
                                    ? "Dữ liệu tướng công đang cập nhật"
                                    : "Offense data updating"}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Strategy Note */}
                        {c.note && (
                          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/30 border border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2">
                            <Quote className="h-3.5 w-3.5 text-cyan-500 shrink-0 mt-0.5" />
                            <p className="leading-relaxed">&quot;{c.note}&quot;</p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
