"use client";

import { useEffect, useState, useRef, useMemo, useCallback } from "react";
import Link from "next/link";
import {
  supabase,
  isSupabaseConfigured,
  ContributorLeaderboardItem,
  AuthorProfile,
  getUserRankInfo,
  getPublicDisplayName,
  getUserAvatar,
  calculateContributorPoints,
  getSupporterBadge,
  formatShortCharName,
  sanitizeTextInput,
  sanitizeSafeUrl,
  reconstructTeamFromMembers,
  TeamMemberRecord,
  fetchMasterTags,
  TacticalTag,
  getTacticalTag,
  matchesVietnameseSearch,
} from "@/utils/supabase";
import { findCharacterByName, SlotCharacter } from "@/data/mockCharacters";
import CharacterCard from "@/components/matchup/CharacterCard";
import { ConfirmModal } from "@/components/admin/AdminModals";
import BackButton from "@/components/ui/BackButton";
import PlayerIdBadge from "@/components/ui/PlayerIdBadge";
import CustomSelect from "@/components/ui/CustomSelect";
import DecoratedAvatar, { SupporterBadgePill } from "@/components/DecoratedAvatar";
import UserAvatar from "@/components/ui/UserAvatar";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  User as UserIcon,
  ThumbsUp,
  Share2,
  Calendar,
  Settings,
  ArrowRight,
  LogOut,
  Edit3,
  Check,
  Loader2,
  Sparkles,
  AlertCircle,
  Save,
  Swords,
  Trash2,
  Clock,
  Quote,
  Upload,
  RotateCcw,
  Search,
  X,
  ArrowUpDown,
  ChevronDown,
} from "lucide-react";

interface MyCounterItem {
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

const INITIAL_VISIBLE_COUNTERS = 15;

export default function ProfilePage() {
  const { language, t, user, isAuthLoading } = useLanguage();
  const isVi = language === "vi";
  const currentUserId = user?.id ?? null;
  const [loadingData, setLoadingData] = useState(false);

  // Dữ liệu từ profiles và contributor_leaderboard
  const [profileData, setProfileData] = useState<AuthorProfile | null>(null);
  const [leaderboardStats, setLeaderboardStats] = useState<ContributorLeaderboardItem | null>(null);
  const [totalDonated, setTotalDonated] = useState<number>(0);

  // Modal Sửa Hồ Sơ State
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [ingameName, setIngameName] = useState("");
  const [guildName, setGuildName] = useState("");
  const [playerId, setPlayerId] = useState("");
  const [bio, setBio] = useState("");
  const [customAvatarUrl, setCustomAvatarUrl] = useState("");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarFileInputRef = useRef<HTMLInputElement>(null);
  const [isSaving, setIsSaving] = useState(false);

  // My Counters State, Filters & Pagination
  const [myCounters, setMyCounters] = useState<MyCounterItem[]>([]);
  const [loadingCounters, setLoadingCounters] = useState(false);
  const [myCounterSearch, setMyCounterSearch] = useState("");
  const [myCounterModeFilter, setMyCounterModeFilter] = useState<"all" | "gvg" | "arena">("all");
  const [myCounterSort, setMyCounterSort] = useState<
    "newest" | "oldest" | "most_votes" | "least_votes"
  >("newest");
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_COUNTERS);
  const [tacticalTags, setTacticalTags] = useState<TacticalTag[]>([]);

  // Refs tránh bật skeleton/spinner khi reload ngầm hoặc quay lại tab trình duyệt
  const loadedUserIdRef = useRef<string | null>(null);
  const hasLoadedCountersRef = useRef(false);

  const filteredMyCounters = useMemo(() => {
    let list = [...myCounters];

    if (myCounterModeFilter !== "all") {
      list = list.filter((c) => (c.matchup?.mode || "gvg") === myCounterModeFilter);
    }

    if (myCounterSearch.trim()) {
      list = list.filter((c) => {
        const matchDef = c.defenseTeam.some((s) =>
          matchesVietnameseSearch(s.name, myCounterSearch)
        );
        const matchOff = c.counterTeam.some((s) =>
          matchesVietnameseSearch(s.name, myCounterSearch)
        );
        const matchNote = matchesVietnameseSearch(c.note || "", myCounterSearch);
        const matchTag = (c.tags || []).some((tg) =>
          matchesVietnameseSearch(tg, myCounterSearch)
        );
        return matchDef || matchOff || matchNote || matchTag;
      });
    }

    list.sort((a, b) => {
      const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
      const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
      if (myCounterSort === "oldest") return timeA - timeB;
      if (myCounterSort === "most_votes") {
        return (b.votes || 0) - (a.votes || 0) || timeB - timeA;
      }
      if (myCounterSort === "least_votes") {
        return (a.votes || 0) - (b.votes || 0) || timeB - timeA;
      }
      return timeB - timeA;
    });

    return list;
  }, [myCounters, myCounterModeFilter, myCounterSearch, myCounterSort]);

  // Reset số lượng hiển thị về 15 mỗi khi người dùng thay đổi bộ lọc/sắp xếp
  useEffect(() => {
    setVisibleCount(INITIAL_VISIBLE_COUNTERS);
  }, [myCounterSearch, myCounterModeFilter, myCounterSort]);

  const visibleCounters = useMemo(
    () => filteredMyCounters.slice(0, visibleCount),
    [filteredMyCounters, visibleCount]
  );
  const remainingCount = Math.max(0, filteredMyCounters.length - visibleCount);
  const hasActiveFilter =
    myCounterSearch.trim().length > 0 || myCounterModeFilter !== "all";

  // Đóng Modal Sửa Hồ Sơ khi nhấn phím Escape
  useEffect(() => {
    if (!isEditModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsEditModalOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isEditModalOpen]);
  const [deleteModalState, setDeleteModalState] = useState<{
    isOpen: boolean;
    counterId: string | null;
    isLoading: boolean;
  }>({ isOpen: false, counterId: null, isLoading: false });

  const [toastMessage, setToastMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 3500);
  };

  const loadUserData = useCallback(async (targetUserId: string, silent = false) => {
    if (!isSupabaseConfigured || !targetUserId) return;

    const showInitialSkeleton = !silent && !hasLoadedCountersRef.current;
    if (showInitialSkeleton) {
      setLoadingData(true);
      setLoadingCounters(true);
    }

    try {
      // 1. Lấy thông tin từ profiles
      const { data: profile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", targetUserId)
        .maybeSingle();

      if (profile) {
        setProfileData(profile);
        setIngameName(profile.ingame_name || "");
        setGuildName(profile.guild_name || "");
        setPlayerId(profile.player_id || "");
        setBio(profile.bio || "");
        setCustomAvatarUrl(profile.custom_avatar_url || "");
      }

      // 2. Lấy số liệu thực chiến từ SQL View contributor_leaderboard
      const { data: stats } = await supabase
        .from("contributor_leaderboard")
        .select("*")
        .eq("id", targetUserId)
        .maybeSingle();

      if (stats) {
        setLeaderboardStats(stats);
      }

      // 2b. Truy vấn tổng số tiền donate đã xác minh của tài khoản này
      const { data: userDonations } = await supabase
        .from("donations")
        .select("amount")
        .eq("user_id", targetUserId)
        .eq("is_verified", true);

      const donatedSum = (userDonations || []).reduce(
        (acc: number, row: any) => acc + Number(row.amount || 0),
        0
      );
      setTotalDonated(donatedSum);

      // 3. Tải danh sách bài giải mã của chính user này (chỉ hiện spinner ở lần đầu khi chưa có dữ liệu)
      try {
        const { data: rawCounters } = await supabase
          .from("counters")
          .select("*, matchups(id, mode, season_id)")
          .eq("author_id", targetUserId)
          .order("created_at", { ascending: false });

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

          const members = (membersData as TeamMemberRecord[]) || [];
          const enriched: MyCounterItem[] = rawCounters.map((c) => {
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
          setMyCounters(enriched);
        } else {
          setMyCounters([]);
        }
        hasLoadedCountersRef.current = true;
      } finally {
        setLoadingCounters(false);
      }
    } catch (err) {
      console.error("Lỗi khi tải thông tin hồ sơ:", err);
    } finally {
      setLoadingData(false);
      setLoadingCounters(false);
    }
  }, []);

  useEffect(() => {
    fetchMasterTags().then(setTacticalTags);
  }, []);

  // Chỉ tải dữ liệu khi user?.id thực sự thay đổi (không nháy loading khi chuyển tab trình duyệt)
  useEffect(() => {
    if (!isSupabaseConfigured || isAuthLoading) return;

    if (!currentUserId) {
      loadedUserIdRef.current = null;
      hasLoadedCountersRef.current = false;
      setProfileData(null);
      setLeaderboardStats(null);
      setTotalDonated(0);
      setMyCounters([]);
      setLoadingData(false);
      setLoadingCounters(false);
      return;
    }

    if (loadedUserIdRef.current === currentUserId) {
      return;
    }
    loadedUserIdRef.current = currentUserId;
    loadUserData(currentUserId, false);
  }, [currentUserId, isAuthLoading, loadUserData]);

  const handleLogin = async () => {
    if (!isSupabaseConfigured) {
      showToast(
        isVi ? "Chưa cấu hình Supabase!" : "Supabase is not configured!",
        "error"
      );
      return;
    }
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: typeof window !== "undefined" ? window.location.origin : undefined,
      },
    });
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    loadedUserIdRef.current = null;
    hasLoadedCountersRef.current = false;
    setProfileData(null);
    setLeaderboardStats(null);
    setMyCounters([]);
  };

  // Nén & resize ảnh Avatar về 256x256px (< 100KB) ngay trên trình duyệt bằng HTML5 Canvas
  const compressAvatarTo256WebP = async (
    file: File
  ): Promise<{ blob: Blob; mime: string }> => {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const imageEl = new Image();
        imageEl.onload = () => resolve(imageEl);
        imageEl.onerror = () =>
          reject(
            new Error(
              isVi ? "Không thể đọc tệp ảnh đã chọn!" : "Could not read selected image!"
            )
          );
        imageEl.src = objectUrl;
      });

      const canvas = document.createElement("canvas");
      canvas.width = 256;
      canvas.height = 256;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context unavailable");

      const minSide = Math.min(img.naturalWidth || img.width, img.height || img.naturalHeight);
      const sx = Math.max(0, ((img.naturalWidth || img.width) - minSide) / 2);
      const sy = Math.max(0, ((img.naturalHeight || img.height) - minSide) / 2);
      ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, 256, 256);

      const toBlob = (mime: string, quality: number) =>
        new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, mime, quality));

      const maxBytes = 100 * 1024;
      let blob = await toBlob("image/webp", 0.85);
      let mime = "image/webp";

      if (blob && blob.size >= maxBytes) {
        const smaller = await toBlob("image/webp", 0.68);
        if (smaller) blob = smaller;
      }

      if (!blob) {
        mime = "image/jpeg";
        blob = await toBlob("image/jpeg", 0.85);
        if (blob && blob.size >= maxBytes) {
          const smallerJpg = await toBlob("image/jpeg", 0.7);
          if (smallerJpg) blob = smallerJpg;
        }
      }

      if (!blob) {
        throw new Error(isVi ? "Lỗi nén ảnh trên trình duyệt!" : "Image compression failed!");
      }

      return { blob, mime };
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  };

  const handleAvatarFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !user) return;

    if (!file.type.startsWith("image/")) {
      showToast(
        isVi ? "Vui lòng chọn tệp ảnh JPG, PNG hoặc WEBP!" : "Please select a JPG, PNG or WEBP image!",
        "error"
      );
      return;
    }

    setUploadingAvatar(true);
    try {
      const { blob, mime } = await compressAvatarTo256WebP(file);
      const uploadPath = `${user.id}/avatar.webp`;

      const { error: uploadErr } = await supabase.storage
        .from("avatars")
        .upload(uploadPath, blob, {
          upsert: true,
          contentType: mime,
          cacheControl: "3600",
        });

      if (uploadErr) throw uploadErr;

      const {
        data: { publicUrl },
      } = supabase.storage.from("avatars").getPublicUrl(uploadPath);

      const finalUrl = `${publicUrl}?t=${Date.now()}`;

      const { error: updateErr } = await supabase
        .from("profiles")
        .update({ custom_avatar_url: finalUrl })
        .eq("id", user.id);

      if (updateErr) throw updateErr;

      setCustomAvatarUrl(finalUrl);
      setProfileData((prev) => (prev ? { ...prev, custom_avatar_url: finalUrl } : prev));
      window.dispatchEvent(new Event("ark-profile-updated"));
      showToast(
        isVi
          ? "Đã tải lên & cập nhật Avatar tùy chỉnh!"
          : "Custom avatar uploaded and saved!",
        "success"
      );
    } catch (err: any) {
      console.error("Lỗi upload avatar:", err);
      showToast(
        err?.message ||
          (isVi
            ? "Không thể tải ảnh lên bucket avatars. Kiểm tra cấu hình Storage!"
            : "Failed to upload avatar to storage!"),
        "error"
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleResetAvatarToGoogle = async () => {
    if (!user) return;
    setUploadingAvatar(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ custom_avatar_url: null })
        .eq("id", user.id);

      if (error) throw error;

      setCustomAvatarUrl("");
      setProfileData((prev) => (prev ? { ...prev, custom_avatar_url: null } : prev));
      window.dispatchEvent(new Event("ark-profile-updated"));
      showToast(
        isVi ? "Đã khôi phục sử dụng ảnh đại diện Google!" : "Reverted to Google avatar!",
        "success"
      );
    } catch (err: any) {
      showToast(
        err?.message || (isVi ? "Không thể đặt lại Avatar!" : "Failed to reset avatar!"),
        "error"
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setIsSaving(true);
    try {
      const cleanPlayerId = sanitizeTextInput(playerId, 20).replace(/^#/, "") || null;
      const safeCustomAvatar = sanitizeSafeUrl(customAvatarUrl) || null;
      const updates = {
        player_id: cleanPlayerId,
        ingame_name: sanitizeTextInput(ingameName, 30) || null,
        guild_name: sanitizeTextInput(guildName, 30) || null,
        bio: sanitizeTextInput(bio, 150) || null,
        custom_avatar_url: safeCustomAvatar,
      };

      const { error } = await supabase
        .from("profiles")
        .update(updates)
        .eq("id", user.id);

      if (error) throw error;

      setProfileData((prev) => (prev ? { ...prev, ...updates } : null));
      window.dispatchEvent(new Event("ark-profile-updated"));
      setIsEditModalOpen(false);
      showToast(
        isVi ? "Đã lưu thông tin hồ sơ thành công!" : "Profile updated successfully!",
        "success"
      );
    } catch (err: any) {
      console.error("Lỗi lưu hồ sơ:", err);
      showToast(
        err?.message ||
          (isVi ? "Không thể lưu thông tin. Vui lòng thử lại!" : "Failed to save profile!"),
        "error"
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteMyCounter = async () => {
    if (!user || !deleteModalState.counterId) return;
    const targetId = deleteModalState.counterId;
    setDeleteModalState((prev) => ({ ...prev, isLoading: true }));

    try {
      // 1. Xóa các dòng con trong team_members trước
      const { error: memberErr } = await supabase
        .from("team_members")
        .delete()
        .eq("parent_id", targetId);

      if (memberErr) throw memberErr;

      // 2. Xóa dòng counter tương ứng (gắn author_id chống IDOR)
      const { error: counterErr } = await supabase
        .from("counters")
        .delete()
        .eq("id", targetId)
        .eq("author_id", user.id);

      if (counterErr) throw counterErr;

      setMyCounters((prev) => prev.filter((c) => c.id !== targetId));
      setDeleteModalState({ isOpen: false, counterId: null, isLoading: false });
      showToast(
        isVi ? "Đã xóa bài giải mã thành công!" : "Counter solution deleted!",
        "success"
      );
      loadUserData(user.id, true);
    } catch (err: any) {
      console.error("Lỗi khi xóa bài giải mã:", err);
      showToast(
        err?.message ||
          (isVi ? "Không thể xóa bài giải mã!" : "Could not delete solution!"),
        "error"
      );
      setDeleteModalState((prev) => ({ ...prev, isLoading: false }));
    }
  };

  const userAvatar =
    getUserAvatar(profileData) ||
    user?.user_metadata?.avatar_url ||
    user?.user_metadata?.picture ||
    "";

  const userName =
    profileData?.display_name ||
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    getPublicDisplayName({ id: user?.id, ingame_name: profileData?.ingame_name });

  const totalCounters = leaderboardStats?.total_counters ?? 0;
  const totalUpvotes = leaderboardStats?.total_upvotes ?? 0;
  const totalPoints = calculateContributorPoints(
    totalCounters,
    totalUpvotes,
    profileData?.penalty_points ?? 0,
    totalDonated
  );
  const supporterBadge = getSupporterBadge(totalDonated);
  const rankInfo = getUserRankInfo(totalPoints, profileData?.custom_title);
  const rankTitle = rankInfo.title;
  const rankBadgeClass = rankInfo.badgeClass;

  const loading = isAuthLoading || (Boolean(currentUserId) && loadingData && !profileData);

  return (
    <main className="flex-1 w-full bg-slate-50 dark:bg-slate-950 transition-colors duration-150">
      <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-3 sm:py-5 space-y-3.5 sm:space-y-4">
        {/* Compact Page Header */}
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <BackButton fallbackUrl="/" label={isVi ? "Quay lại" : "Back"} />
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="hidden sm:flex h-6 w-6 items-center justify-center rounded-md bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30 shrink-0">
                <UserIcon className="h-3.5 w-3.5" />
              </span>
              <h1 className="text-sm sm:text-lg font-black tracking-tight text-slate-900 dark:text-white uppercase truncate">
                {t("profile_title", "Hồ Sơ Cá Nhân")}
              </h1>
            </div>
          </div>

          <Link
            href="/settings"
            className="min-h-[34px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition shrink-0 whitespace-nowrap"
          >
            <Settings className="h-3.5 w-3.5" />
            <span>{t("nav_settings", "Cài đặt")}</span>
          </Link>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-14 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <Loader2 className="h-6 w-6 animate-spin text-cyan-500 mb-2" />
            <p className="text-xs text-slate-400">
              {isVi
                ? "Đang tải thông tin hồ sơ và số liệu đóng góp..."
                : "Loading profile and contribution stats..."}
            </p>
          </div>
        ) : !user ? (
          /* Unauthenticated Prompt */
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center max-w-md mx-auto space-y-4">
            <div className="w-16 h-16 rounded-full bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 flex items-center justify-center mx-auto ring-1 ring-cyan-500/20">
              <UserIcon className="h-8 w-8" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {isVi ? "Chưa đăng nhập" : "Not Signed In"}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {isVi
                  ? "Đăng nhập bằng tài khoản Google để lưu trữ giải pháp counter tháp thủ, ghi danh Bảng Xếp Hạng và quản lý hồ sơ cá nhân."
                  : "Sign in with Google to track your counter strategies, climb the Leaderboard, and customize your profile."}
              </p>
            </div>
            <button
              type="button"
              onClick={handleLogin}
              className="min-h-[42px] inline-flex items-center justify-center gap-2 w-full rounded-xl bg-cyan-500 hover:bg-cyan-600 active:scale-95 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition"
            >
              <span>{t("common_login_google", "Đăng nhập Google")}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Compact Profile Overview Card (~1/2 chiều cao cũ) */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 sm:p-4 space-y-3">
              {/* Top Row: Avatar + Identity + Actions [✎ Sửa hồ sơ] [Đăng xuất] */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <DecoratedAvatar
                    src={userAvatar}
                    alt={userName}
                    size="lg"
                    totalDonated={totalDonated}
                    points={totalPoints}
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
                        {userName}
                      </h2>
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border whitespace-nowrap ${rankBadgeClass}`}>
                        {rankTitle}
                      </span>
                      {supporterBadge && (
                        <SupporterBadgePill
                          tier={supporterBadge.tier}
                          label={supporterBadge.label}
                        />
                      )}
                      {profileData?.guild_name && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 whitespace-nowrap">
                          Guild: {profileData.guild_name}
                        </span>
                      )}
                      {profileData?.player_id && (
                        <PlayerIdBadge playerId={profileData.player_id} size="sm" />
                      )}
                    </div>

                    <div className="flex items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-400 flex-wrap">
                      {profileData?.ingame_name ? (
                        <span className="text-cyan-600 dark:text-cyan-400 font-semibold">
                          IGN: {profileData.ingame_name}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setIsEditModalOpen(true)}
                          className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-semibold hover:underline"
                        >
                          <AlertCircle className="h-3 w-3 shrink-0" />
                          <span>
                            {isVi
                              ? "Chưa đặt IGN — bấm Sửa hồ sơ để cập nhật"
                              : "No IGN set — click Edit Profile"}
                          </span>
                        </button>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {new Date(user.created_at).toLocaleDateString(isVi ? "vi-VN" : "en-US")}
                      </span>
                      {profileData?.bio && (
                        <span className="italic text-slate-500 dark:text-slate-400 truncate max-w-full sm:max-w-xs">
                          &quot;{profileData.bio}&quot;
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Action Buttons: [✎ Sửa hồ sơ] + [Đăng xuất] */}
                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={() => setIsEditModalOpen(true)}
                    className="min-h-[34px] inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/35 bg-cyan-500/10 hover:bg-cyan-500 text-cyan-700 hover:text-white dark:text-cyan-300 dark:hover:text-white px-3 py-1.5 text-xs font-bold transition active:scale-95 whitespace-nowrap"
                  >
                    <Edit3 className="h-3.5 w-3.5 shrink-0" />
                    <span>{isVi ? "Sửa hồ sơ" : "Edit Profile"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="min-h-[34px] inline-flex items-center gap-1.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-3 py-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/40 transition active:scale-95 whitespace-nowrap"
                  >
                    <LogOut className="h-3.5 w-3.5 shrink-0" />
                    <span>{t("nav_logout", "Đăng xuất")}</span>
                  </button>
                </div>
              </div>

              {/* Compact 3-Stat Bar (bài đã đăng • lượt thích • tổng điểm) */}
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
                <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300">
                    <Sparkles className="h-3.5 w-3.5 text-cyan-500 shrink-0" />
                    <span>{rankTitle}</span>
                    <span className="text-slate-400">({rankInfo.progressPercent}%)</span>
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

                <p className="text-[10px] text-slate-400 dark:text-slate-500">
                  {isVi
                    ? "Quy đổi: 1 giải pháp = +20đ • 1 lượt thích = +100đ • 1.000đ donate = +50đ"
                    : "Scoring: 1 solution = +20 pts • 1 vote = +100 pts • 1,000 VND donated = +50 pts"}
                </p>
              </div>
            </div>

            {/* Danh sách bài giải mã của tôi (hiển thị trực tiếp, bỏ thanh 2 tab & tiêu đề lặp) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2 min-w-0">
                  <Swords className="h-4 w-4 text-cyan-500 shrink-0" />
                  <h2 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                    {hasActiveFilter
                      ? isVi
                        ? `Hiển thị ${filteredMyCounters.length} / ${myCounters.length} bài`
                        : `Showing ${filteredMyCounters.length} / ${myCounters.length} solutions`
                      : isVi
                      ? `Đang hiển thị ${myCounters.length} bài`
                      : `Showing ${myCounters.length} solutions`}
                  </h2>
                </div>
                <Link
                  href="/"
                  className="text-xs font-semibold text-cyan-600 dark:text-cyan-400 hover:underline inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
                >
                  <span>{isVi ? "+ Đóng góp thêm" : "+ Contribute more"}</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>

              {loadingCounters && myCounters.length === 0 ? (
                <div className="flex items-center justify-center py-12 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <Loader2 className="h-6 w-6 animate-spin text-cyan-500" />
                </div>
              ) : myCounters.length === 0 ? (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mx-auto">
                    <Swords className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                    {isVi
                      ? "Bạn chưa chia sẻ bài giải mã nào."
                      : "You haven't shared any counter solutions yet."}
                  </p>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto">
                    {isVi
                      ? "Hãy vào Bàn Chiến Thuật xếp đội hình phá tháp và lưu giải pháp đầu tiên để nhận điểm cống hiến!"
                      : "Head to the Tactical Board and save your first counter strategy to earn contribution points!"}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Thanh Công Cụ Tìm Kiếm, Lọc Chế Độ & Sắp Xếp Bài Giải Mã */}
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                    {/* Ô tìm kiếm theo tướng hoặc ghi chú */}
                    <div className="relative flex-1 min-w-0">
                      <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
                      <input
                        type="text"
                        value={myCounterSearch}
                        onChange={(e) => setMyCounterSearch(e.target.value)}
                        placeholder={
                          isVi
                            ? "Tìm theo tên tướng (thủ/công) hoặc ghi chú..."
                            : "Search by hero name (def/atk) or note..."
                        }
                        className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 pl-8.5 pr-8 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 outline-none focus:border-cyan-500 dark:focus:border-cyan-400 transition"
                      />
                      {myCounterSearch && (
                        <button
                          type="button"
                          onClick={() => setMyCounterSearch("")}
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
                            onClick={() => setMyCounterModeFilter(opt.id)}
                            className={`min-h-[30px] px-2.5 py-1 rounded-md text-[11px] font-bold transition whitespace-nowrap ${
                              myCounterModeFilter === opt.id
                                ? "bg-white dark:bg-slate-800 text-cyan-600 dark:text-cyan-400 shadow-2xs"
                                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                            }`}
                          >
                            {isVi ? opt.labelVi : opt.labelEn}
                          </button>
                        ))}
                      </div>

                      <CustomSelect
                        value={myCounterSort}
                        onChange={setMyCounterSort}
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

                  {filteredMyCounters.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center space-y-2">
                      <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        {isVi
                          ? "Không có bài giải mã nào khớp với bộ lọc hiện tại."
                          : "No counter solutions match your current filter."}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setMyCounterSearch("");
                          setMyCounterModeFilter("all");
                          setMyCounterSort("newest");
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

                          return (
                            <div
                              key={c.id || idx}
                              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 sm:p-4 space-y-3 hover:border-slate-300 dark:hover:border-slate-700 transition"
                            >
                              {/* Header gọn trên Mobile: Mode + Ngày đăng + Vote bên trái, Cụm nút [✎ Sửa] & [🗑 Xóa] gọn bên phải */}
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

                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDeleteModalState({
                                          isOpen: true,
                                          counterId: c.id,
                                          isLoading: false,
                                        })
                                      }
                                      className="min-h-[32px] inline-flex items-center gap-1 rounded-lg bg-rose-500/10 hover:bg-rose-600 text-rose-600 hover:text-white dark:text-rose-400 dark:hover:text-white border border-rose-500/30 px-2.5 py-1 text-[11px] font-bold transition-colors whitespace-nowrap"
                                      title={isVi ? "Xóa bài giải mã này" : "Delete this solution"}
                                    >
                                      <Trash2 className="h-3 w-3 shrink-0" />
                                      <span>{isVi ? "Xóa" : "Delete"}</span>
                                    </button>
                                  </div>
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
                                        {isVi ? "Không có dữ liệu tướng thủ" : "No defense hero data"}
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
                                        {isVi ? "Không có dữ liệu tướng công" : "No offense hero data"}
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
                            onClick={() => setVisibleCount((prev) => prev + INITIAL_VISIBLE_COUNTERS)}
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

            {/* Quick Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Link
                href="/"
                className="group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 hover:border-cyan-500/50 transition-colors flex items-center justify-between"
              >
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white group-hover:text-cyan-500 transition-colors">
                    {isVi ? "Đến Bàn Chiến Thuật" : "Open Tactical Board"}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {isVi
                      ? "Tạo và kiểm tra đội hình khắc chế tháp thủ"
                      : "Compose and look up counter formations"}
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-cyan-500 group-hover:translate-x-1 transition-all" />
              </Link>

              <Link
                href="/leaderboard"
                className="group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 hover:border-cyan-500/50 transition-colors flex items-center justify-between"
              >
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white group-hover:text-cyan-500 transition-colors">
                    {isVi ? "Xem Bảng Xếp Hạng" : "View Leaderboard"}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {isVi
                      ? "Theo dõi thứ hạng và thành tích của bạn trên server"
                      : "Track your server rank and contributions"}
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-cyan-500 group-hover:translate-x-1 transition-all" />
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Modal Chỉnh Sửa Hồ Sơ Cá Nhân */}
      {isEditModalOpen && user && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/75 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => setIsEditModalOpen(false)}
        >
          <div
            className="relative w-[calc(100vw-1.5rem)] sm:w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl flex flex-col max-h-[92vh] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 shrink-0">
                  <Edit3 className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {isVi
                      ? "Cập Nhật Hồ Sơ & Tướng"
                      : "Update Profile & In-Game Info"}
                  </h3>
                  <p className="text-[11px] text-slate-400 truncate">
                    {isVi
                      ? "Hiển thị công khai trên Bảng Xếp Hạng & Bàn Chiến Thuật"
                      : "Publicly shown on Leaderboard & Tactical Board"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition shrink-0"
                aria-label={t("common_close", "Đóng")}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Modal Form Body */}
            <form
              onSubmit={handleSaveProfile}
              className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4"
            >
              {/* Ảnh đại diện (Avatar tùy chỉnh) */}
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100 block">
                      {isVi ? "Ảnh đại diện (Avatar)" : "Profile Avatar"}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {isVi
                        ? "Tải ảnh từ máy (tự nén 256×256px WebP < 100KB) hoặc dán URL trực tiếp"
                        : "Upload image (auto-compressed 256×256px WebP < 100KB) or paste direct URL"}
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={uploadingAvatar || !customAvatarUrl}
                    onClick={handleResetAvatarToGoogle}
                    className="min-h-[32px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition disabled:opacity-45 self-start sm:self-auto"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>{isVi ? "Dùng lại ảnh Google" : "Use Google Avatar"}</span>
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                  <UserAvatar
                    src={
                      sanitizeSafeUrl(customAvatarUrl) ||
                      profileData?.avatar_url ||
                      user?.user_metadata?.avatar_url ||
                      user?.user_metadata?.picture ||
                      ""
                    }
                    name={userName}
                    sizeClass="w-14 h-14"
                    textClass="text-lg font-black"
                    className="ring-2 ring-cyan-500/30 shrink-0"
                  />

                  <div className="flex-1 w-full space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        ref={avatarFileInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={handleAvatarFileUpload}
                      />
                      <button
                        type="button"
                        disabled={uploadingAvatar}
                        onClick={() => avatarFileInputRef.current?.click()}
                        className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white px-3 py-1.5 text-xs font-semibold transition disabled:opacity-60"
                      >
                        {uploadingAvatar ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Upload className="h-3.5 w-3.5 text-cyan-400" />
                        )}
                        <span>
                          {uploadingAvatar
                            ? isVi
                              ? "Đang xử lý & tải lên..."
                              : "Compressing & uploading..."
                            : isVi
                            ? "Tải ảnh từ máy lên"
                            : "Upload from device"}
                        </span>
                      </button>
                    </div>

                    <input
                      type="text"
                      value={customAvatarUrl}
                      onChange={(e) => setCustomAvatarUrl(e.target.value)}
                      placeholder={
                        isVi
                          ? "Hoặc dán link ảnh trực tiếp (https://...)"
                          : "Or paste direct image URL (https://...)"
                      }
                      className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 outline-none transition focus:border-cyan-500"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Ingame Name */}
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {isVi ? "Tên trong game (IGN)" : "In-Game Name (IGN)"}
                  </label>
                  <input
                    type="text"
                    maxLength={30}
                    value={ingameName}
                    onChange={(e) => setIngameName(e.target.value)}
                    placeholder={isVi ? "Ví dụ: ArkSlayer99..." : "e.g., ArkSlayer99..."}
                    className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50 px-3 py-1.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 outline-none transition focus:border-cyan-500 focus:bg-white dark:focus:bg-slate-900"
                  />
                </div>

                {/* Guild Name */}
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {isVi ? "Bang Hội (Guild)" : "Guild Name"}
                  </label>
                  <input
                    type="text"
                    maxLength={30}
                    value={guildName}
                    onChange={(e) => setGuildName(e.target.value)}
                    placeholder={isVi ? "Ví dụ: Valkyrie, Eden..." : "e.g., Valkyrie, Eden..."}
                    className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50 px-3 py-1.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 outline-none transition focus:border-cyan-500 focus:bg-white dark:focus:bg-slate-900"
                  />
                </div>

                {/* Player ID (UID) */}
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                    <span>{isVi ? "Player ID (UID)" : "Player ID (UID)"}</span>
                    {playerId && (
                      <span className="text-[10px] text-cyan-600 dark:text-cyan-400 font-mono">
                        {playerId.startsWith("#") ? playerId : `#${playerId}`}
                      </span>
                    )}
                  </label>
                  <input
                    type="text"
                    maxLength={20}
                    value={playerId}
                    onChange={(e) => setPlayerId(e.target.value)}
                    placeholder={isVi ? "Ví dụ: 143467717..." : "e.g., 143467717..."}
                    className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50 px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-white placeholder-slate-400 outline-none transition focus:border-cyan-500 focus:bg-white dark:focus:bg-slate-900"
                  />
                </div>
              </div>

              {/* Bio / Giới thiệu */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {isVi ? "Tiểu sử / Lời nhắn chiến thuật (Bio)" : "Bio / Tactical Motto"}
                </label>
                <textarea
                  rows={2}
                  maxLength={150}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder={
                    isVi
                      ? "Chia sẻ phương châm chiến thuật hoặc lời chào đến anh em trong server..."
                      : "Share your tactical motto or greeting to the community..."
                  }
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50 p-3 text-xs text-slate-900 dark:text-white placeholder-slate-400 outline-none transition focus:border-cyan-500 focus:bg-white dark:focus:bg-slate-900"
                />
                <div className="text-right text-[10px] text-slate-400">
                  {bio.length}/150 {isVi ? "ký tự" : "chars"}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  {t("common_cancel", "Hủy")}
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-600 active:scale-95 px-4 py-2 text-xs font-bold text-white shadow-xs transition disabled:opacity-60"
                >
                  {isSaving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {isSaving
                      ? t("settings_saving", "Đang lưu...")
                      : isVi
                      ? "Lưu Thay Đổi"
                      : "Save Changes"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Modal Xóa Bài Giải Mã */}
      <ConfirmModal
        isOpen={deleteModalState.isOpen}
        title={isVi ? "Xác nhận xóa bài giải mã" : "Confirm Delete Solution"}
        message={
          isVi
            ? "Bạn có chắc chắn muốn xóa vĩnh viễn bài giải mã này khỏi cộng đồng không? Điểm đóng góp và lượt thích từ bài này cũng sẽ bị trừ tương ứng."
            : "Permanently delete this counter solution? Points and votes from it will be deducted accordingly."
        }
        confirmText={isVi ? "Xóa bài" : "Delete"}
        cancelText={t("common_cancel", "Hủy")}
        isDanger={true}
        isLoading={deleteModalState.isLoading}
        onConfirm={handleDeleteMyCounter}
        onCancel={() =>
          setDeleteModalState({ isOpen: false, counterId: null, isLoading: false })
        }
      />

      {/* Toast Notification */}
      {toastMessage && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold shadow-2xl border animate-in fade-in slide-in-from-bottom-2 duration-200 ${
            toastMessage.type === "success"
              ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 border-slate-700 dark:border-slate-300"
              : "bg-rose-900 text-white border-rose-700"
          }`}
        >
          {toastMessage.type === "success" ? (
            <Check className="h-4 w-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" />
          )}
          <span>{toastMessage.text}</span>
        </div>
      )}
    </main>
  );
}
