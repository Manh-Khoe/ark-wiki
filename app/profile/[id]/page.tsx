"use client";

import { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  supabase,
  isSupabaseConfigured,
  ContributorLeaderboardItem,
  AuthorProfile,
  getUserRankInfo,
  reconstructTeamFromMembers,
  TeamMemberRecord,
  getPublicDisplayName,
  getUserAvatar,
  calculateContributorPoints,
  fetchUserChallengeBonusPoints,
  getSupporterBadge,
  fetchMasterTags,
  TacticalTag,
} from "@/utils/supabase";
import BackButton from "@/components/ui/BackButton";
import BackToTopButton from "@/components/ui/BackToTopButton";
import ProfileOverviewCard from "@/components/profile/ProfileOverviewCard";
import ProfileCountersSection, {
  ProfileCounterItem,
} from "@/components/profile/ProfileCountersSection";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  User as UserIcon,
  Swords,
  Loader2,
  ArrowRight,
  AlertCircle,
} from "lucide-react";

export default function PublicProfilePage() {
  const params = useParams();
  const router = useRouter();
  const userId = params?.id as string;
  const { language, t, user } = useLanguage();
  const currentUserId = user?.id ?? null;
  const isVi = language === "vi";

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<AuthorProfile | null>(null);
  const [stats, setStats] = useState<ContributorLeaderboardItem | null>(null);
  const [counters, setCounters] = useState<ProfileCounterItem[]>([]);
  const [tacticalTags, setTacticalTags] = useState<TacticalTag[]>([]);
  const [totalDonated, setTotalDonated] = useState<number>(0);
  const [challengeBonus, setChallengeBonus] = useState<number>(0);
  const [notFound, setNotFound] = useState(false);

  // Chống tải lại / nháy loading khi chuyển tab trình duyệt
  const loadedTargetIdRef = useRef<string | null>(null);

  // Nếu bấm vào chính mình từ Bảng Xếp Hạng -> chuyển thẳng sang /profile
  useEffect(() => {
    if (currentUserId && userId && currentUserId === userId) {
      router.replace("/profile");
    }
  }, [currentUserId, userId, router]);

  useEffect(() => {
    fetchMasterTags().then(setTacticalTags);
  }, []);

  useEffect(() => {
    if (!userId || !isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    if (loadedTargetIdRef.current === userId) {
      return;
    }
    loadedTargetIdRef.current = userId;

    let cancelled = false;

    async function loadPublicProfile() {
      try {
        setLoading(true);
        setNotFound(false);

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

        if (cancelled) return;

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
            custom_avatar_url: lbData.custom_avatar_url ?? null,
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

        if (cancelled) return;

        const donatedSum = (userDonations || []).reduce(
          (acc: number, row: any) => acc + Number(row.amount || 0),
          0
        );
        setTotalDonated(donatedSum || Number(lbData?.total_donated || 0));

        // 2c. Truy vấn điểm thưởng Thử Thách
        const bonusPoints = await fetchUserChallengeBonusPoints(userId);
        if (cancelled) return;
        setChallengeBonus(Math.max(bonusPoints, Number(lbData?.challenge_bonus_points || 0)));

        // 3. Lấy danh sách giải pháp counter đã đóng góp bởi user này
        const { data: rawCounters } = await supabase
          .from("counters")
          .select("*, matchups(id, mode, season_id)")
          .eq("author_id", userId)
          .order("created_at", { ascending: false });

        if (cancelled) return;

        if (rawCounters && rawCounters.length > 0) {
          const parentIds = Array.from(
            new Set([
              ...rawCounters.map((c) => c.id),
              ...rawCounters.map((c) => c.matchup_id).filter(Boolean),
            ])
          );

          const { data: membersData } = await supabase
            .from("team_members")
            .select("*")
            .in("parent_id", parentIds);

          if (cancelled) return;

          const members = (membersData as TeamMemberRecord[]) || [];

          const enriched: ProfileCounterItem[] = rawCounters.map((c) => {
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
        } else {
          setCounters([]);
        }
      } catch (err) {
        console.error("Lỗi khi tải hồ sơ công khai:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadPublicProfile();

    return () => {
      cancelled = true;
    };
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
    totalDonated,
    challengeBonus
  );
  const supporterBadge = getSupporterBadge(totalDonated);
  const rankInfo = getUserRankInfo(totalPoints, customTitle);
  const rankTitle = rankInfo.title;
  const rankBadgeClass = rankInfo.badgeClass;

  const isRedirectingSelf = Boolean(currentUserId && userId && currentUserId === userId);

  return (
    <main className="flex-1 w-full bg-slate-50 dark:bg-slate-950 transition-colors duration-150">
      <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-3 sm:py-5 space-y-3.5 sm:space-y-4">
        {/* Compact Page Header */}
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <BackButton
              fallbackUrl="/leaderboard"
              label={isVi ? "Quay lại Bảng Xếp Hạng" : "Back to Leaderboard"}
            />
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="hidden sm:flex h-6 w-6 items-center justify-center rounded-md bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30 shrink-0">
                <UserIcon className="h-3.5 w-3.5" />
              </span>
              <h1 className="text-sm sm:text-lg font-black tracking-tight text-slate-900 dark:text-white uppercase truncate">
                {t("profile_public_title", "Hồ Sơ Chiến Lược Gia")}
              </h1>
            </div>
          </div>

          <Link
            href="/leaderboard"
            className="hidden sm:inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition shrink-0 whitespace-nowrap"
          >
            <span>{isVi ? "Bảng Xếp Hạng" : "Leaderboard"}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Loading / Redirecting / Not Found / Profile Content */}
        {loading || isRedirectingSelf ? (
          <div className="flex flex-col items-center justify-center py-14 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <Loader2 className="h-6 w-6 animate-spin text-cyan-500 mb-2" />
            <p className="text-xs text-slate-400">
              {isRedirectingSelf
                ? isVi
                  ? "Đang chuyển về Hồ sơ cá nhân..."
                  : "Opening your personal profile..."
                : isVi
                ? "Đang tải hồ sơ chiến lược gia..."
                : "Loading tactician profile..."}
            </p>
          </div>
        ) : notFound ? (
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
          <div className="space-y-4">
            {/* Compact Profile Overview Card (Dùng chung với /profile) */}
            <ProfileOverviewCard
              avatarUrl={avatarUrl}
              displayName={publicDisplayName}
              rankTitle={rankTitle}
              rankBadgeClass={rankBadgeClass}
              rankInfo={rankInfo}
              supporterBadge={supporterBadge}
              guildName={guildName}
              playerId={playerId}
              bio={bio}
              totalDonated={totalDonated}
              totalCounters={totalCounters}
              totalUpvotes={totalUpvotes}
              totalPoints={totalPoints}
              isVi={isVi}
              metaLine={
                <span className="inline-flex items-center gap-1 text-slate-400">
                  <Swords className="h-3 w-3 text-indigo-400" />
                  {isVi
                    ? `Đóng góp: ${totalCounters} giải pháp`
                    : `Contributions: ${totalCounters} solutions`}
                </span>
              }
            />

            {/* Contributed Counters Section (Dùng chung bộ lọc, tìm kiếm, sort CustomSelect, bộ đếm động, phân trang 15 bài) */}
            <ProfileCountersSection
              counters={counters}
              isLoading={loading}
              tacticalTags={tacticalTags}
              isVi={isVi}
              isOwnProfile={false}
              currentUserId={currentUserId}
            />
          </div>
        )}
      </div>

      {/* Nút cuộn nhanh lên đầu trang cho cả PC & Mobile */}
      <BackToTopButton />
    </main>
  );
}
