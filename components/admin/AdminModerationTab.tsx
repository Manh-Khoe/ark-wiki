"use client";

import React, { useState, useEffect, useMemo } from "react";
import { User } from "@supabase/supabase-js";
import {
  supabase,
  isSupabaseConfigured,
  AuthorProfile,
  MatchupRecord,
  DonationRecord,
  getPublicDisplayName,
  getUserAvatar,
  matchesVietnameseSearch,
  formatShortCharName,
  sanitizeTextInput,
  ChallengeConfig,
  DEFAULT_CHALLENGE_CONFIG,
  fetchChallengeConfig,
} from "@/utils/supabase";
import {
  Character,
  findCharacterByName,
  getBondById,
  getGearById,
  getElementConfig,
} from "@/data/mockCharacters";
import CharacterCard from "@/components/matchup/CharacterCard";
import { MasterCharacterItem } from "./AdminTelemetryTab";
import PlayerIdBadge from "@/components/ui/PlayerIdBadge";
import UserAvatar from "@/components/ui/UserAvatar";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  Swords,
  Users,
  Search,
  ArrowUpDown,
  RefreshCw,
  Loader2,
  Trash2,
  Shield,
  ShieldAlert,
  Save,
  CheckCircle2,
  AlertTriangle,
  Eye,
  ExternalLink,
  HeartHandshake,
  Clock,
  Check,
  RotateCcw,
  Flame,
  Sliders,
} from "lucide-react";
import CustomSelect from "@/components/ui/CustomSelect";
import BackToTopButton from "@/components/ui/BackToTopButton";

type SortOption = "newest" | "oldest" | "most_votes" | "least_votes";

export interface TeamMemberDetail {
  character_name: string;
  slot_index?: number;
  bond_id?: string | null;
  gears?: string[];
}

export interface CounterAdminItem {
  id: string;
  matchup_id: string;
  mode?: string;
  author_id?: string | null;
  note: string;
  tags?: string[] | null;
  votes: number;
  created_at?: string;
  profiles?: AuthorProfile | null;
  defense_team?: TeamMemberDetail[];
  counter_team?: TeamMemberDetail[];
}

export interface EmptyMatchupItem {
  id: string;
  matchup_hash?: string;
  mode?: string;
  author_id?: string | null;
  author?: AuthorProfile | null;
  created_at?: string;
  defense_team: TeamMemberDetail[];
}

export interface AdminChallengeItem {
  id: string;
  matchup_id: string;
  author_id: string;
  note: string;
  status: "open" | "solved" | "closed";
  solved_by_counter_id: string | null;
  solver_id: string | null;
  reward_multiplier: number | null;
  created_at: string;
  solved_at: string | null;
  mode: "gvg" | "arena";
  boosts_count: number;
  authorProfile?: AuthorProfile | null;
  solverProfile?: AuthorProfile | null;
  defense_team: TeamMemberDetail[];
}

interface AdminModerationTabProps {
  characterMap: Map<string, MasterCharacterItem>;
  currentUser: User | null;
  showToast: (text: string, type?: "success" | "error") => void;
  openConfirmModal: (opts: {
    title: string;
    message: React.ReactNode;
    confirmText?: string;
    cancelText?: string;
    isDanger?: boolean;
    isLoading?: boolean;
    children?: React.ReactNode;
    onConfirm: () => Promise<void> | void;
  }) => void;
  openImagePreview: (url: string, title?: string) => void;
}

export default function AdminModerationTab({
  characterMap,
  currentUser,
  showToast,
  openConfirmModal,
  openImagePreview,
}: AdminModerationTabProps) {
  const { hideNsfwBonds } = useLanguage();
  const [modSubTab, setModSubTab] = useState<
    "counters" | "empty_matchups" | "users" | "donations" | "challenges"
  >("counters");

  // Counters Moderation state
  const [countersList, setCountersList] = useState<CounterAdminItem[]>([]);
  const [loadingCounters, setLoadingCounters] = useState(false);
  const [counterSearchTerm, setCounterSearchTerm] = useState("");
  const [counterModeFilter, setCounterModeFilter] = useState<
    "all" | "GVG" | "Arena"
  >("all");
  const [counterSortOption, setCounterSortOption] =
    useState<SortOption>("newest");
  const [counterVisibleCount, setCounterVisibleCount] = useState<number>(15);

  // Empty Matchups (0 giải pháp) state
  const [emptyMatchups, setEmptyMatchups] = useState<EmptyMatchupItem[]>([]);
  const [loadingEmptyMatchups, setLoadingEmptyMatchups] = useState(false);
  const [emptyMatchupSearch, setEmptyMatchupSearch] = useState("");

  // Users Moderation state
  const [usersList, setUsersList] = useState<AuthorProfile[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState<
    "all" | "admin" | "contributor" | "viewer"
  >("all");
  const [userUidFilter, setUserUidFilter] = useState<
    "all" | "linked" | "unlinked"
  >("all");
  const [userPenaltyFilter, setUserPenaltyFilter] = useState<
    "all" | "penalized" | "clean"
  >("all");
  const [userSortBy, setUserSortBy] = useState<
    "name_asc" | "role_desc" | "penalty_desc" | "newest" | "oldest"
  >("newest");
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [savingUserId, setSavingUserId] = useState<string | null>(null);

  // Donations Moderation state
  const [donationsList, setDonationsList] = useState<DonationRecord[]>([]);
  const [loadingDonations, setLoadingDonations] = useState(false);
  const [processingDonationId, setProcessingDonationId] = useState<string | null>(null);

  // Challenges & Dynamic Config state (4.3 Thử Thách & Cấu Hình)
  const [challengeConfig, setChallengeConfig] = useState<ChallengeConfig>(
    DEFAULT_CHALLENGE_CONFIG
  );
  const [challengeConfigDraft, setChallengeConfigDraft] = useState<ChallengeConfig>(
    DEFAULT_CHALLENGE_CONFIG
  );
  const [loadingChallengeConfig, setLoadingChallengeConfig] = useState(false);
  const [savingChallengeConfig, setSavingChallengeConfig] = useState(false);
  const [challengesList, setChallengesList] = useState<AdminChallengeItem[]>([]);
  const [loadingChallenges, setLoadingChallenges] = useState(false);
  const [deletingChallengeId, setDeletingChallengeId] = useState<string | null>(null);
  const [challengeStatusFilter, setChallengeStatusFilter] = useState<
    "all" | "open" | "solved" | "closed"
  >("all");
  const [challengeModeFilter, setChallengeModeFilter] = useState<
    "all" | "GVG" | "Arena"
  >("all");
  const [challengeSearch, setChallengeSearch] = useState("");
  const [challengeVisibleCount, setChallengeVisibleCount] = useState<number>(15);

  // 1. Fetch Counters & Detailed Team Members (with bond & gears)
  const fetchModerationCounters = async () => {
    if (!isSupabaseConfigured) return;
    setLoadingCounters(true);
    try {
      let counters: any[] | null = null;
      const { data: countersWithCustom, error } = await supabase
        .from("counters")
        .select(`
          id,
          matchup_id,
          author_id,
          note,
          tags,
          votes,
          created_at,
          profiles:author_id (id, display_name, ingame_name, avatar_url, custom_avatar_url, role, penalty_points)
        `)
        .order("created_at", { ascending: false })
        .limit(300);

      if (!error && countersWithCustom) {
        counters = countersWithCustom;
      } else {
        const { data: countersFallback, error: fallbackErr } = await supabase
          .from("counters")
          .select(`
            id,
            matchup_id,
            author_id,
            note,
            tags,
            votes,
            created_at,
            profiles:author_id (id, display_name, ingame_name, avatar_url, role, penalty_points)
          `)
          .order("created_at", { ascending: false })
          .limit(300);
        if (fallbackErr || !countersFallback) return;
        counters = countersFallback;
      }

      if (!counters) return;

      const counterIds = counters.map((c) => c.id);
      const matchupIds = Array.from(
        new Set(counters.map((c) => c.matchup_id).filter(Boolean))
      );

      // Query team_members với đầy đủ bond_id và gears
      const allParentIds = [...counterIds, ...matchupIds];
      const { data: members } = await supabase
        .from("team_members")
        .select(
          "parent_id, team_type, character_name, slot_index, bond_id, gears"
        )
        .in("parent_id", allParentIds)
        .order("slot_index", { ascending: true });

      // Lấy thêm matchup_hash và mode để lọc GVG / Arena và dự phòng
      const { data: matchups } = await supabase
        .from("matchups")
        .select("id, matchup_hash, mode")
        .in("id", matchupIds);

      const hashByMatchupId: Record<string, string> = {};
      const modeByMatchupId: Record<string, string> = {};
      matchups?.forEach((m: any) => {
        hashByMatchupId[m.id] = m.matchup_hash || "";
        modeByMatchupId[m.id] = m.mode || "GVG";
      });

      const defenseMap: Record<string, TeamMemberDetail[]> = {};
      const offenseMap: Record<string, TeamMemberDetail[]> = {};

      members?.forEach((m) => {
        const item: TeamMemberDetail = {
          character_name: m.character_name,
          slot_index: m.slot_index,
          bond_id: m.bond_id,
          gears: m.gears || [],
        };
        if (m.team_type === "defense") {
          if (!defenseMap[m.parent_id]) defenseMap[m.parent_id] = [];
          defenseMap[m.parent_id].push(item);
        } else if (m.team_type === "offense") {
          if (!offenseMap[m.parent_id]) offenseMap[m.parent_id] = [];
          offenseMap[m.parent_id].push(item);
        }
      });

      const enriched: CounterAdminItem[] = counters.map((c: any) => {
        let defTeam = defenseMap[c.matchup_id] || [];
        if (defTeam.length === 0 && hashByMatchupId[c.matchup_id]) {
          defTeam = hashByMatchupId[c.matchup_id]
            .split("-")
            .map((s) => ({ character_name: s.trim() }))
            .filter((item) => Boolean(item.character_name));
        }
        return {
          ...c,
          mode: modeByMatchupId[c.matchup_id] || "GVG",
          defense_team: defTeam,
          counter_team: offenseMap[c.id] || [],
        };
      });

      setCountersList(enriched);
    } catch (err) {
      console.error("Lỗi khi tải counters kiểm duyệt:", err);
    } finally {
      setLoadingCounters(false);
    }
  };

  // 2. Fetch Empty Matchups (0 giải pháp)
  const fetchEmptyMatchups = async () => {
    if (!isSupabaseConfigured) return;
    setLoadingEmptyMatchups(true);
    try {
      // Lấy tất cả matchups kèm count counters
      const { data: matchups, error } = await supabase
        .from("matchups")
        .select(`
          id,
          matchup_hash,
          mode,
          author_id,
          created_at,
          counters (id)
        `)
        .order("created_at", { ascending: false });

      if (error || !matchups) return;

      // Lọc các matchup có 0 counters
      const emptyList = matchups.filter(
        (m: any) => !m.counters || m.counters.length === 0
      );

      const emptyIds = emptyList.map((m) => m.id);
      const authorIds = Array.from(
        new Set(emptyList.map((m: any) => m.author_id).filter(Boolean))
      ) as string[];

      const authorMap: Record<string, AuthorProfile> = {};
      if (authorIds.length > 0) {
        const { data: authorProfiles } = await supabase
          .from("profiles")
          .select("id, display_name, ingame_name, avatar_url, role, penalty_points")
          .in("id", authorIds);
        authorProfiles?.forEach((p) => {
          authorMap[p.id] = p;
        });
      }

      // Lấy chi tiết tướng thủ của các empty matchups
      const defMap: Record<string, TeamMemberDetail[]> = {};
      if (emptyIds.length > 0) {
        const { data: members } = await supabase
          .from("team_members")
          .select(
            "parent_id, team_type, character_name, slot_index, bond_id, gears"
          )
          .in("parent_id", emptyIds)
          .eq("team_type", "defense")
          .order("slot_index", { ascending: true });

        members?.forEach((m) => {
          if (!defMap[m.parent_id]) defMap[m.parent_id] = [];
          defMap[m.parent_id].push({
            character_name: m.character_name,
            slot_index: m.slot_index,
            bond_id: m.bond_id,
            gears: m.gears || [],
          });
        });
      }

      const formatted: EmptyMatchupItem[] = emptyList.map((m: any) => {
        let team = defMap[m.id] || [];
        if (team.length === 0 && m.matchup_hash) {
          team = m.matchup_hash
            .split("-")
            .map((s: string) => ({ character_name: s.trim() }))
            .filter((item: any) => Boolean(item.character_name));
        }
        return {
          id: m.id,
          matchup_hash: m.matchup_hash,
          mode: m.mode,
          author_id: m.author_id || null,
          author: m.author_id ? authorMap[m.author_id] || null : null,
          created_at: m.created_at,
          defense_team: team,
        };
      });

      setEmptyMatchups(formatted);
    } catch (err) {
      console.error("Lỗi khi tải đội hình thủ trống:", err);
    } finally {
      setLoadingEmptyMatchups(false);
    }
  };

  // 3. Fetch Users
  const fetchUsers = async () => {
    if (!isSupabaseConfigured) return;
    setLoadingUsers(true);
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(500);

      if (!error && data) {
        setUsersList(data);
      }
    } catch (err) {
      console.error("Lỗi khi tải người dùng:", err);
    } finally {
      setLoadingUsers(false);
    }
  };

  // 4. Fetch Donations
  const fetchDonations = async () => {
    if (!isSupabaseConfigured) return;
    setLoadingDonations(true);
    try {
      const { data, error } = await supabase
        .from("donations")
        .select("*")
        .order("is_verified", { ascending: true })
        .order("created_at", { ascending: false });

      if (!error && data) {
        setDonationsList(data as DonationRecord[]);
      }
    } catch (err) {
      console.error("Lỗi khi tải danh sách đóng góp:", err);
    } finally {
      setLoadingDonations(false);
    }
  };

  // Tải Cấu hình Động & Danh sách Thử Thách (4.3)
  const fetchAdminChallengesAndConfig = async () => {
    if (!isSupabaseConfigured) return;
    setLoadingChallengeConfig(true);
    setLoadingChallenges(true);
    try {
      const [configData, { data: rawChallenges, error: chErr }] = await Promise.all([
        fetchChallengeConfig().catch(() => DEFAULT_CHALLENGE_CONFIG),
        supabase
          .from("challenges")
          .select(
            "id, matchup_id, author_id, note, status, solved_by_counter_id, solver_id, reward_multiplier, created_at, solved_at, matchups(id, mode)"
          )
          .order("created_at", { ascending: false })
          .limit(200),
      ]);

      setChallengeConfig(configData);
      setChallengeConfigDraft(configData);
      setLoadingChallengeConfig(false);

      if (chErr) throw chErr;

      const list = rawChallenges || [];
      if (list.length === 0) {
        setChallengesList([]);
        return;
      }

      const profileIds = Array.from(
        new Set(
          list
            .flatMap((c: any) => [c.author_id, c.solver_id])
            .filter(Boolean)
        )
      ) as string[];
      const matchupIds = Array.from(
        new Set(list.map((c: any) => c.matchup_id).filter(Boolean))
      ) as string[];
      const challengeIds = list.map((c: any) => c.id).filter(Boolean) as string[];

      const [
        { data: profRows },
        { data: defRows },
        { data: boostRows },
      ] = await Promise.all([
        profileIds.length > 0
          ? supabase
              .from("profiles")
              .select("id, display_name, ingame_name, avatar_url, custom_avatar_url, role")
              .in("id", profileIds)
          : Promise.resolve({ data: [] as any[] }),
        matchupIds.length > 0
          ? supabase
              .from("team_members")
              .select("parent_id, character_name, slot_index, bond_id, gears")
              .in("parent_id", matchupIds)
              .eq("team_type", "defense")
              .order("slot_index", { ascending: true })
          : Promise.resolve({ data: [] as any[] }),
        challengeIds.length > 0
          ? supabase
              .from("challenge_boosts")
              .select("challenge_id")
              .in("challenge_id", challengeIds)
          : Promise.resolve({ data: [] as any[] }),
      ]);

      const profMap = new Map<string, AuthorProfile>();
      (profRows || []).forEach((p: any) => {
        if (p?.id) profMap.set(p.id, p);
      });

      const defMap = new Map<string, TeamMemberDetail[]>();
      (defRows || []).forEach((m: any) => {
        const arr = defMap.get(m.parent_id) || [];
        arr.push({
          character_name: m.character_name,
          slot_index: m.slot_index,
          bond_id: m.bond_id,
          gears: Array.isArray(m.gears) ? m.gears : [],
        });
        defMap.set(m.parent_id, arr);
      });

      const boostCountMap = new Map<string, number>();
      (boostRows || []).forEach((b: any) => {
        if (b?.challenge_id) {
          boostCountMap.set(b.challenge_id, (boostCountMap.get(b.challenge_id) || 0) + 1);
        }
      });

      const hydrated: AdminChallengeItem[] = list.map((c: any) => {
        const matchupRel = Array.isArray(c.matchups) ? c.matchups[0] : c.matchups;
        const defTeam = defMap.get(c.matchup_id) || [];
        const resolvedMode: "gvg" | "arena" =
          matchupRel?.mode === "arena" || defTeam.length > 3 ? "arena" : "gvg";

        return {
          id: c.id,
          matchup_id: c.matchup_id,
          author_id: c.author_id,
          note: c.note || "",
          status: c.status,
          solved_by_counter_id: c.solved_by_counter_id || null,
          solver_id: c.solver_id || null,
          reward_multiplier: c.reward_multiplier ?? null,
          created_at: c.created_at,
          solved_at: c.solved_at || null,
          mode: resolvedMode,
          boosts_count: boostCountMap.get(c.id) || 0,
          authorProfile: profMap.get(c.author_id) || null,
          solverProfile: c.solver_id ? profMap.get(c.solver_id) || null : null,
          defense_team: defTeam,
        };
      });

      setChallengesList(hydrated);
    } catch (err: any) {
      console.error("Lỗi khi tải Thử Thách & Cấu hình:", err);
      showToast(err?.message || "Không thể tải danh sách Thử Thách!", "error");
    } finally {
      setLoadingChallengeConfig(false);
      setLoadingChallenges(false);
    }
  };

  const handleSaveChallengeConfig = async () => {
    const nextConfig: ChallengeConfig = {
      max_open_per_user: Math.max(1, Math.floor(Number(challengeConfigDraft.max_open_per_user) || 1)),
      max_daily_per_user: Math.max(1, Math.floor(Number(challengeConfigDraft.max_daily_per_user) || 1)),
      default_spam_penalty: Math.max(0, Math.floor(Number(challengeConfigDraft.default_spam_penalty) || 0)),
      x3_boost_threshold: Math.max(2, Math.floor(Number(challengeConfigDraft.x3_boost_threshold) || 2)),
    };

    setSavingChallengeConfig(true);
    try {
      const { error } = await supabase.from("system_settings").upsert(
        {
          key: "challenge_config",
          value: nextConfig,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "key" }
      );
      if (error) throw error;

      setChallengeConfig(nextConfig);
      setChallengeConfigDraft(nextConfig);
      window.dispatchEvent(new CustomEvent("ark-challenges-updated"));
      showToast("Đã lưu cấu hình Thử Thách thành công!");
    } catch (err: any) {
      showToast(err?.message || "Không thể lưu cấu hình!", "error");
    } finally {
      setSavingChallengeConfig(false);
    }
  };

  const handleDeleteChallengeDirect = (item: AdminChallengeItem) => {
    const authorName = getPublicDisplayName(item.authorProfile);
    openConfirmModal({
      title: "Xác nhận xóa Thử Thách",
      message: `Xóa vĩnh viễn Thử Thách của "${authorName}" (không trừ điểm tác giả)? Các lượt +1 Cần giải đi kèm cũng sẽ bị xóa.`,
      confirmText: "Xóa Thử Thách",
      cancelText: "Hủy",
      isDanger: true,
      onConfirm: async () => {
        setDeletingChallengeId(item.id);
        try {
          const { error } = await supabase.rpc("admin_delete_challenge", {
            p_challenge_id: item.id,
            p_penalty_points: 0,
          });
          if (error) throw error;
          setChallengesList((prev) => prev.filter((c) => c.id !== item.id));
          window.dispatchEvent(new CustomEvent("ark-challenges-updated"));
          showToast("Đã xóa thử thách thành công!");
        } catch (err: any) {
          showToast(err?.message || "Không thể xóa thử thách!", "error");
        } finally {
          setDeletingChallengeId(null);
        }
      },
    });
  };

  const handleDeleteChallengeWithPenalty = (item: AdminChallengeItem) => {
    const authorName = getPublicDisplayName(item.authorProfile);
    let penaltyPoints = Math.max(
      0,
      Number(challengeConfig.default_spam_penalty ?? 50)
    );

    const ModalContent = () => {
      const [localPenalty, setLocalPenalty] = useState(penaltyPoints);
      const handleChangePenalty = (val: number) => {
        const sanitized = Math.max(0, isNaN(val) ? 0 : Math.floor(val));
        setLocalPenalty(sanitized);
        penaltyPoints = sanitized;
      };

      return (
        <div className="space-y-3 mt-1">
          <div className="p-2.5 rounded-lg bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs space-y-1">
            <div className="font-bold text-slate-800 dark:text-slate-100">
              Tác giả: {authorName}
            </div>
            <p className="text-slate-600 dark:text-slate-300 line-clamp-2 italic">
              &ldquo;{item.note}&rdquo;
            </p>
          </div>

          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 space-y-2.5 text-left">
            <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 font-bold text-xs">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>Phạt Điểm Chống Spam Tác Giả</span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
              Thử thách rác sẽ bị xóa vĩnh viễn và cộng dồn điểm phạt trực tiếp
              vào tài khoản của <strong>{authorName}</strong>.
            </p>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <input
                type="number"
                min={0}
                step={10}
                value={localPenalty}
                onChange={(e) => handleChangePenalty(Number(e.target.value))}
                className="w-24 rounded-lg border border-rose-400/50 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-extrabold text-rose-600 dark:text-rose-400 outline-none focus:border-rose-500"
              />
              <button
                type="button"
                onClick={() => handleChangePenalty(25)}
                className="px-2 py-1.5 rounded-lg font-bold bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-400 border border-rose-500/30 transition-colors"
              >
                25đ
              </button>
              <button
                type="button"
                onClick={() => handleChangePenalty(50)}
                className="px-2 py-1.5 rounded-lg font-bold bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-400 border border-rose-500/30 transition-colors"
              >
                50đ
              </button>
              <button
                type="button"
                onClick={() => handleChangePenalty(100)}
                className="px-2 py-1.5 rounded-lg font-bold bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-400 border border-rose-500/30 transition-colors"
              >
                100đ
              </button>
              <button
                type="button"
                onClick={() => handleChangePenalty(0)}
                className="px-2 py-1.5 rounded-lg text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
              >
                0đ
              </button>
            </div>
          </div>
        </div>
      );
    };

    openConfirmModal({
      title: "Xóa Rác & Phạt Tác Giả Thử Thách",
      message: "Bạn có chắc chắn muốn xóa thử thách vi phạm này không?",
      confirmText: "Xóa Rác & Phạt",
      cancelText: "Hủy",
      isDanger: true,
      children: <ModalContent />,
      onConfirm: async () => {
        setDeletingChallengeId(item.id);
        try {
          const { error } = await supabase.rpc("admin_delete_challenge", {
            p_challenge_id: item.id,
            p_penalty_points: penaltyPoints,
          });
          if (error) throw error;
          setChallengesList((prev) => prev.filter((c) => c.id !== item.id));
          window.dispatchEvent(new CustomEvent("ark-challenges-updated"));
          showToast(
            penaltyPoints > 0
              ? `Đã xóa thử thách rác và phạt ${penaltyPoints}đ tác giả!`
              : "Đã xóa thử thách thành công!"
          );
        } catch (err: any) {
          showToast(err?.message || "Lỗi khi xóa & phạt thử thách!", "error");
        } finally {
          setDeletingChallengeId(null);
        }
      },
    });
  };

  useEffect(() => {
    if (modSubTab === "counters") fetchModerationCounters();
    if (modSubTab === "empty_matchups") fetchEmptyMatchups();
    if (modSubTab === "users") fetchUsers();
    if (modSubTab === "donations") {
      fetchDonations();
      if (usersList.length === 0) fetchUsers();
    }
    if (modSubTab === "challenges") {
      fetchAdminChallengesAndConfig();
    }
  }, [modSubTab]);

  useEffect(() => {
    setChallengeVisibleCount(15);
  }, [challengeStatusFilter, challengeModeFilter, challengeSearch]);

  const filteredChallenges = useMemo(() => {
    return challengesList.filter((item) => {
      if (challengeStatusFilter !== "all" && item.status !== challengeStatusFilter) {
        return false;
      }
      if (
        challengeModeFilter !== "all" &&
        item.mode.toUpperCase() !== challengeModeFilter.toUpperCase()
      ) {
        return false;
      }
      if (challengeSearch.trim()) {
        const authorName = item.authorProfile ? getPublicDisplayName(item.authorProfile) : "";
        const solverName = item.solverProfile ? getPublicDisplayName(item.solverProfile) : "";
        const defNames = item.defense_team.map((m) => m.character_name).join(" ");
        const haystack = `${authorName} ${solverName} ${item.note} ${defNames}`;
        if (!matchesVietnameseSearch(haystack, challengeSearch)) {
          return false;
        }
      }
      return true;
    });
  }, [
    challengesList,
    challengeStatusFilter,
    challengeModeFilter,
    challengeSearch,
  ]);

  const visibleChallenges = useMemo(
    () => filteredChallenges.slice(0, challengeVisibleCount),
    [filteredChallenges, challengeVisibleCount]
  );

  const userProfileMap = useMemo(() => {
    const map = new Map<string, any>();
    usersList.forEach((u) => {
      if (u?.id) map.set(u.id, u);
    });
    return map;
  }, [usersList]);

  const sortedUsersForDropdown = useMemo(() => {
    return [...usersList].sort((a, b) =>
      getPublicDisplayName(a).localeCompare(getPublicDisplayName(b), "vi")
    );
  }, [usersList]);

  // Reset phân trang Counter khi đổi bộ lọc / sắp xếp
  useEffect(() => {
    setCounterVisibleCount(15);
  }, [counterSearchTerm, counterModeFilter, counterSortOption]);

  // Bộ lọc và sắp xếp counters
  const filteredAndSortedCounters = useMemo(() => {
    let result = [...countersList];

    if (counterModeFilter !== "all") {
      result = result.filter(
        (c) => (c.mode || "GVG").toUpperCase() === counterModeFilter.toUpperCase()
      );
    }

    if (counterSearchTerm.trim()) {
      result = result.filter((c) => {
        const authorName =
          c.profiles?.ingame_name || c.profiles?.display_name || "";
        const note = c.note || "";
        const tagsStr = Array.isArray(c.tags) ? c.tags.join(" ") : "";
        const defNames =
          c.defense_team?.map((m) => m.character_name).join(" ") || "";
        const offNames =
          c.counter_team?.map((m) => m.character_name).join(" ") || "";

        return (
          matchesVietnameseSearch(authorName, counterSearchTerm) ||
          matchesVietnameseSearch(note, counterSearchTerm) ||
          matchesVietnameseSearch(tagsStr, counterSearchTerm) ||
          matchesVietnameseSearch(defNames, counterSearchTerm) ||
          matchesVietnameseSearch(offNames, counterSearchTerm)
        );
      });
    }

    result.sort((a, b) => {
      if (counterSortOption === "newest") {
        return (
          new Date(b.created_at || "").getTime() -
          new Date(a.created_at || "").getTime()
        );
      }
      if (counterSortOption === "oldest") {
        return (
          new Date(a.created_at || "").getTime() -
          new Date(b.created_at || "").getTime()
        );
      }
      if (counterSortOption === "most_votes") {
        return (b.votes || 0) - (a.votes || 0);
      }
      if (counterSortOption === "least_votes") {
        return (a.votes || 0) - (b.votes || 0);
      }
      return 0;
    });

    return result;
  }, [countersList, counterSearchTerm, counterModeFilter, counterSortOption]);

  const hasCounterResettableState = Boolean(
    counterSearchTerm.trim() ||
      counterModeFilter !== "all" ||
      counterSortOption !== "newest"
  );

  // Thống kê cơ cấu phân quyền toàn bộ thành viên
  const userRoleStats = useMemo(() => {
    let admin = 0;
    let contributor = 0;
    let viewer = 0;
    usersList.forEach((u) => {
      const r = (u.role || "viewer").toLowerCase();
      if (r === "admin") admin += 1;
      else if (r === "contributor") contributor += 1;
      else viewer += 1;
    });
    return { admin, contributor, viewer };
  }, [usersList]);

  // Bộ lọc và sắp xếp thành viên
  const filteredAndSortedUsers = useMemo(() => {
    const filtered = usersList.filter((u) => {
      if (userSearch.trim()) {
        const matched =
          matchesVietnameseSearch(u.display_name, userSearch) ||
          matchesVietnameseSearch(u.ingame_name, userSearch) ||
          matchesVietnameseSearch(u.player_id, userSearch) ||
          matchesVietnameseSearch(u.id, userSearch);
        if (!matched) return false;
      }

      if (userRoleFilter !== "all") {
        const r = (u.role || "viewer").toLowerCase();
        if (r !== userRoleFilter) return false;
      }

      if (userUidFilter === "linked" && !u.player_id) return false;
      if (userUidFilter === "unlinked" && Boolean(u.player_id)) return false;

      const penalty = u.penalty_points || 0;
      if (userPenaltyFilter === "penalized" && penalty <= 0) return false;
      if (userPenaltyFilter === "clean" && penalty > 0) return false;

      return true;
    });

    const roleWeight = (role?: string) => {
      const r = (role || "viewer").toLowerCase();
      if (r === "admin") return 3;
      if (r === "contributor") return 2;
      return 1;
    };

    filtered.sort((a, b) => {
      if (userSortBy === "name_asc") {
        return getPublicDisplayName(a).localeCompare(
          getPublicDisplayName(b),
          "vi"
        );
      }
      if (userSortBy === "role_desc") {
        return (
          roleWeight(b.role) - roleWeight(a.role) ||
          getPublicDisplayName(a).localeCompare(getPublicDisplayName(b), "vi")
        );
      }
      if (userSortBy === "penalty_desc") {
        return (
          (b.penalty_points || 0) - (a.penalty_points || 0) ||
          getPublicDisplayName(a).localeCompare(getPublicDisplayName(b), "vi")
        );
      }
      if (userSortBy === "newest") {
        return (
          new Date(b.created_at || 0).getTime() -
          new Date(a.created_at || 0).getTime()
        );
      }
      if (userSortBy === "oldest") {
        return (
          new Date(a.created_at || 0).getTime() -
          new Date(b.created_at || 0).getTime()
        );
      }
      return 0;
    });

    return filtered;
  }, [
    usersList,
    userSearch,
    userRoleFilter,
    userUidFilter,
    userPenaltyFilter,
    userSortBy,
  ]);

  const hasUserResettableState = Boolean(
    userSearch.trim() ||
      userRoleFilter !== "all" ||
      userUidFilter !== "all" ||
      userPenaltyFilter !== "all" ||
      userSortBy !== "newest"
  );

  // Xóa bài counter với Modal xác nhận + Trừ điểm spam + Cảnh báo liên kết Thử Thách
  const handleDeleteCounterPrompt = async (counter: CounterAdminItem) => {
    let isLinkedToChallenge = false;
    if (isSupabaseConfigured) {
      try {
        const { data: linkedChallenge } = await supabase
          .from("challenges")
          .select("id")
          .eq("solved_by_counter_id", counter.id)
          .maybeSingle();
        isLinkedToChallenge = Boolean(linkedChallenge?.id);
      } catch {
        isLinkedToChallenge = false;
      }
    }

    let penaltyPoints = 0;
    const authorName =
      counter.profiles?.ingame_name ||
      counter.profiles?.display_name ||
      "Tác giả ẩn danh";
    const autoDeductPoints = 20 + (counter.votes || 0) * 100;

    const ModalContent = () => {
      const [localPenalty, setLocalPenalty] = useState(0);

      const handleChangePenalty = (val: number) => {
        setLocalPenalty(val);
        penaltyPoints = val;
      };

      return (
        <div className="space-y-3.5 text-xs text-slate-600 dark:text-slate-300">
          {isLinkedToChallenge && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/35 text-amber-800 dark:text-amber-300 text-xs font-semibold leading-relaxed">
              ⚠️ Bài này là lời giải của một Thử Thách. Nếu xóa, điểm thưởng phá
              giải sẽ bị thu hồi và Thử Thách có thể được mở lại.
            </div>
          )}

          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-300 text-xs leading-relaxed">
            <span className="font-bold flex items-center gap-1.5 mb-1 text-rose-600 dark:text-rose-400">
              <AlertTriangle className="h-4 w-4" />
              Tác giả sẽ tự động bị trừ điểm hệ thống:
            </span>
            Khi xóa bài giải mã này, tác giả{" "}
            <strong className="font-semibold text-rose-600 dark:text-rose-400">
              {authorName}
            </strong>{" "}
            sẽ tự động mất{" "}
            <span className="font-bold underline">
              20đ bài viết + {(counter.votes || 0) * 100}đ lượt thích (tổng:{" "}
              {autoDeductPoints}đ)
            </span>
            .
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
            <label className="block font-bold text-slate-800 dark:text-slate-200">
              Điểm Phạt Spam Bổ Sung (Tùy chọn):
            </label>
            <p className="text-[11px] text-slate-400 leading-normal">
              Cộng dồn vào cột điểm phạt <code>penalty_points</code> trong hồ sơ
              tác giả để giảm thứ hạng trên Bảng Xếp Hạng.
            </p>
            <div className="flex items-center gap-2 pt-1">
              <input
                type="number"
                min={0}
                value={localPenalty}
                onChange={(e) =>
                  handleChangePenalty(
                    Math.max(0, Number(e.target.value) || 0)
                  )
                }
                className="w-24 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono font-bold text-xs"
              />
              <button
                type="button"
                onClick={() => handleChangePenalty(localPenalty + 10)}
                className="px-2.5 py-1.5 rounded-lg font-bold bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-400 border border-rose-500/30 transition-colors"
              >
                +10đ
              </button>
              <button
                type="button"
                onClick={() => handleChangePenalty(localPenalty + 20)}
                className="px-2.5 py-1.5 rounded-lg font-bold bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-400 border border-rose-500/30 transition-colors"
              >
                +20đ
              </button>
              <button
                type="button"
                onClick={() => handleChangePenalty(0)}
                className="px-2 py-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                Đặt lại (0đ)
              </button>
            </div>
          </div>
        </div>
      );
    };

    openConfirmModal({
      title: "Xác nhận xóa Bài Giải Pháp Counter",
      message:
        "Bạn có chắc chắn muốn xóa bài giải pháp counter này không? Dữ liệu và lượt bình chọn liên quan sẽ bị xóa vĩnh viễn.",
      confirmText: "Xác Nhận Xóa Bài",
      isDanger: true,
      children: <ModalContent />,
      onConfirm: async () => {
        try {
          await supabase
            .from("team_members")
            .delete()
            .eq("parent_id", counter.id);
          const { error } = await supabase
            .from("counters")
            .delete()
            .eq("id", counter.id);
          if (error) throw error;

          // Nếu có phạt spam bổ sung
          if (penaltyPoints > 0 && counter.author_id) {
            try {
              const { data: profile } = await supabase
                .from("profiles")
                .select("penalty_points")
                .eq("id", counter.author_id)
                .maybeSingle();

              const currentPenalty = profile?.penalty_points || 0;
              await supabase
                .from("profiles")
                .update({ penalty_points: currentPenalty + penaltyPoints })
                .eq("id", counter.author_id);
            } catch (err) {
              console.warn("Không thể cập nhật penalty_points:", err);
            }
          }

          setCountersList((prev) => prev.filter((c) => c.id !== counter.id));
          window.dispatchEvent(new CustomEvent("ark-challenges-updated"));
          showToast("Đã xóa giải pháp counter thành công!");

          // Kiểm tra xem matchup có còn giải pháp nào không
          if (counter.matchup_id) {
            const { count } = await supabase
              .from("counters")
              .select("id", { count: "exact", head: true })
              .eq("matchup_id", counter.matchup_id);

            if (count === 0) {
              // Gợi ý xóa đội thủ trống
              setTimeout(() => {
                openConfirmModal({
                  title: "Đội Hình Thủ Hiện Đang Trống (0 giải pháp)",
                  message:
                    "Đội hình thủ tương ứng hiện không còn bài giải pháp nào. Bạn có muốn xóa luôn Đội hình Thủ này khỏi Meta Tier List không?",
                  confirmText: "Xóa Đội Thủ Trống",
                  cancelText: "Giữ Lại",
                  isDanger: true,
                  onConfirm: async () => {
                    await handleDeleteEmptyMatchup(counter.matchup_id);
                  },
                });
              }, 400);
            }
          }
        } catch (err: any) {
          showToast(err.message || "Lỗi khi xóa giải pháp", "error");
        }
      },
    });
  };

  // Xóa đội hình thủ trống (0 giải pháp)
  const handleDeleteEmptyMatchup = async (matchupId: string) => {
    try {
      await supabase
        .from("team_members")
        .delete()
        .eq("parent_id", matchupId)
        .eq("team_type", "defense");

      const { error } = await supabase
        .from("matchups")
        .delete()
        .eq("id", matchupId);

      if (error) throw error;

      setEmptyMatchups((prev) => prev.filter((m) => m.id !== matchupId));
      showToast("Đã xóa đội hình thủ trống thành công!");
    } catch (err: any) {
      showToast(err.message || "Lỗi xóa đội thủ", "error");
    }
  };

  const handlePromptDeleteEmptyMatchup = (item: EmptyMatchupItem) => {
    let penaltyPoints = 0;
    const authorDisplay = item.author_id
      ? getPublicDisplayName(item.author || { id: item.author_id })
      : "Không rõ";

    const ModalContent = () => {
      const [localPenalty, setLocalPenalty] = useState(0);

      const handleChangePenalty = (val: number) => {
        setLocalPenalty(val);
        penaltyPoints = val;
      };

      return (
        <div className="space-y-3.5 text-xs text-slate-600 dark:text-slate-300">
          <div>
            Bạn có chắc chắn muốn xóa đội hình thủ{" "}
            <strong className="font-mono text-rose-500">
              #{item.id.slice(0, 8)}
            </strong>{" "}
            (hiện có 0 bài giải pháp) khỏi hệ thống không?
          </div>

          {item.author_id && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="font-bold text-slate-800 dark:text-slate-200 flex items-center justify-between">
                <span>Phạt Spam Người Tạo ({authorDisplay}):</span>
                <span className="text-[11px] font-mono text-rose-500">
                  +{localPenalty}đ
                </span>
              </div>
              <p className="text-[11px] text-slate-400 leading-normal">
                Cộng điểm phạt vào cột <code>penalty_points</code> của người tạo nếu cố tình tạo đội thủ rác / spam.
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <input
                  type="number"
                  min={0}
                  value={localPenalty}
                  onChange={(e) =>
                    handleChangePenalty(
                      Math.max(0, Number(e.target.value) || 0)
                    )
                  }
                  className="w-24 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono font-bold text-xs"
                />
                <button
                  type="button"
                  onClick={() => handleChangePenalty(0)}
                  className={`px-2.5 py-1.5 rounded-lg font-bold border transition-colors ${
                    localPenalty === 0
                      ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 border-transparent"
                      : "bg-slate-500/10 text-slate-600 dark:text-slate-300 border-slate-500/20"
                  }`}
                >
                  +0đ
                </button>
                <button
                  type="button"
                  onClick={() => handleChangePenalty(localPenalty + 10)}
                  className="px-2.5 py-1.5 rounded-lg font-bold bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-400 border border-rose-500/30 transition-colors"
                >
                  +10đ
                </button>
                <button
                  type="button"
                  onClick={() => handleChangePenalty(localPenalty + 20)}
                  className="px-2.5 py-1.5 rounded-lg font-bold bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-400 border border-rose-500/30 transition-colors"
                >
                  +20đ
                </button>
              </div>
            </div>
          )}
        </div>
      );
    };

    openConfirmModal({
      title: "Xác nhận xóa Đội Hình Thủ Trống",
      message: `Xóa đội thủ #${item.id.slice(0, 8)} khỏi Meta Tier List.`,
      confirmText: "Xóa Đội Thủ",
      isDanger: true,
      children: <ModalContent />,
      onConfirm: async () => {
        if (penaltyPoints > 0 && item.author_id) {
          try {
            const { data: profile } = await supabase
              .from("profiles")
              .select("penalty_points")
              .eq("id", item.author_id)
              .maybeSingle();

            const currentPenalty = profile?.penalty_points || 0;
            await supabase
              .from("profiles")
              .update({ penalty_points: currentPenalty + penaltyPoints })
              .eq("id", item.author_id);
          } catch (err) {
            console.warn("Không thể cập nhật penalty_points cho empty matchup:", err);
          }
        }
        await handleDeleteEmptyMatchup(item.id);
      },
    });
  };

  const handleUpdateDonationUser = async (
    donationId: string,
    newUserId: string
  ) => {
    if (!isSupabaseConfigured) return;
    setProcessingDonationId(donationId);
    const normalizedUserId = newUserId.trim() || null;
    try {
      const { error } = await supabase
        .from("donations")
        .update({ user_id: normalizedUserId })
        .eq("id", donationId);

      if (error) throw error;

      setDonationsList((prev) =>
        prev.map((d) =>
          d.id === donationId ? { ...d, user_id: normalizedUserId } : d
        )
      );
      showToast(
        normalizedUserId
          ? "Đã liên kết khoản ủng hộ với thành viên!"
          : "Đã gỡ liên kết thành viên cho khoản ủng hộ."
      );
    } catch (err: any) {
      showToast(err.message || "Lỗi cập nhật liên kết thành viên", "error");
    } finally {
      setProcessingDonationId(null);
    }
  };

  // Duyệt hoặc xóa đơn đóng góp (Donations)
  const handleApproveDonation = async (donation: DonationRecord) => {
    if (!isSupabaseConfigured) return;
    setProcessingDonationId(donation.id);
    try {
      const { error } = await supabase
        .from("donations")
        .update({ is_verified: true })
        .eq("id", donation.id);

      if (error) throw error;

      setDonationsList((prev) =>
        prev.map((d) =>
          d.id === donation.id ? { ...d, is_verified: true } : d
        )
      );
      showToast(`Đã duyệt đóng góp của ${donation.donor_name} lên Bảng Vàng!`);
    } catch (err: any) {
      showToast(err.message || "Lỗi khi duyệt đóng góp", "error");
    } finally {
      setProcessingDonationId(null);
    }
  };

  const handleDeleteDonationPrompt = (donation: DonationRecord) => {
    openConfirmModal({
      title: "Xác nhận xóa đơn đóng góp",
      message: (
        <span>
          Bạn có chắc chắn muốn xóa đơn đóng góp từ{" "}
          <strong className="font-semibold text-rose-500">
            {donation.donor_name}
          </strong>{" "}
          ({Number(donation.amount || 0).toLocaleString("vi-VN")}đ)?
        </span>
      ),
      confirmText: "Xóa Đơn",
      isDanger: true,
      onConfirm: async () => {
        try {
          const { error } = await supabase
            .from("donations")
            .delete()
            .eq("id", donation.id);
          if (error) throw error;
          setDonationsList((prev) => prev.filter((d) => d.id !== donation.id));
          showToast("Đã xóa đơn đóng góp thành công!");
        } catch (err: any) {
          showToast(err.message || "Lỗi xóa đơn đóng góp", "error");
        }
      },
    });
  };

  // Cập nhật phân quyền thành viên
  const handleUpdateUserRole = async (userId: string, newRole: string) => {
    if (currentUser && currentUser.id === userId && newRole !== "admin") {
      showToast(
        "Bạn không thể tự hạ quyền Admin của chính tài khoản mình!",
        "error"
      );
      return;
    }

    setSavingUserId(userId);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ role: newRole })
        .eq("id", userId);
      if (error) throw error;

      setUsersList((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, role: newRole } : u))
      );
      showToast("Đã cập nhật phân quyền thành viên!");
    } catch (err: any) {
      showToast(err.message || "Lỗi cập nhật quyền", "error");
    } finally {
      setSavingUserId(null);
    }
  };

  // Cập nhật danh hiệu vinh danh custom_title
  const handleUpdateUserTitle = async (
    userId: string,
    customTitle: string | null
  ) => {
    setSavingUserId(userId);
    try {
      const cleanTitle = customTitle ? sanitizeTextInput(customTitle, 60) || null : null;
      const { error } = await supabase
        .from("profiles")
        .update({ custom_title: cleanTitle })
        .eq("id", userId);
      if (error) throw error;

      setUsersList((prev) =>
        prev.map((u) =>
          u.id === userId ? { ...u, custom_title: cleanTitle } : u
        )
      );
      showToast("Đã lưu danh hiệu vinh danh!");
    } catch (err: any) {
      showToast(err.message || "Lỗi lưu danh hiệu", "error");
    } finally {
      setSavingUserId(null);
    }
  };

  // Xóa vĩnh viễn tài khoản thành viên qua RPC admin_delete_user
  const handleDeleteUserAccount = (userItem: AuthorProfile) => {
    if (!userItem.id) return;
    if (currentUser && currentUser.id === userItem.id) {
      showToast("Bạn không thể xóa chính tài khoản Admin đang đăng nhập!", "error");
      return;
    }

    openConfirmModal({
      title: "Xác nhận xóa vĩnh viễn tài khoản",
      message: (
        <div className="space-y-2">
          <p>
            Bạn chuẩn bị xóa tài khoản{" "}
            <strong className="text-rose-600 dark:text-rose-400">
              {userItem.ingame_name || userItem.display_name || "Ẩn danh"}
            </strong>
            .
          </p>
          <p className="font-semibold text-rose-600 dark:text-rose-400">
            Xóa vĩnh viễn tài khoản này sẽ xóa toàn bộ bài giải mã, lượt vote và xóa khỏi Bảng Xếp Hạng. Không thể hoàn tác!
          </p>
        </div>
      ),
      confirmText: "Xóa Vĩnh Viễn",
      isDanger: true,
      onConfirm: async () => {
        try {
          const { error } = await supabase.rpc("admin_delete_user", {
            target_user_id: userItem.id,
          });
          if (error) throw error;

          setUsersList((prev) => prev.filter((u) => u.id !== userItem.id));
          await fetchUsers();
          showToast("Đã xóa vĩnh viễn tài khoản thành công!");
        } catch (err: any) {
          showToast(err.message || "Lỗi khi xóa tài khoản", "error");
        }
      },
    });
  };

  // Render thẻ tướng kèm Badge Bond & Gear (Requirement 5)
  const renderCharacterCardWithEquipment = (
    member: TeamMemberDetail,
    keyPrefix: string,
    compact = false
  ) => {
    const char = characterMap.get(member.character_name.toLowerCase().trim());
    const bond = member.bond_id ? getBondById(member.bond_id) : null;
    const gears = (member.gears || [])
      .map((gId) => getGearById(gId))
      .filter(Boolean);

    const hasEquipment = Boolean(bond || gears.length > 0);

    return (
      <div
        key={`${keyPrefix}-${member.character_name}-${member.slot_index ?? ""}`}
        className={`flex flex-col rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 min-w-0 ${
          compact ? "p-1.5 sm:p-2 space-y-1" : "p-2 space-y-1.5"
        }`}
      >
        <div
          className={`flex ${
            compact
              ? "flex-col xl:flex-row xl:items-center gap-1 xl:gap-1.5"
              : "items-center gap-2"
          } min-w-0`}
        >
          {char?.avatar_url ? (
            <div
              className="relative group shrink-0 cursor-pointer"
              onClick={() =>
                openImagePreview(char.avatar_url!, member.character_name)
              }
              title="Phóng to ảnh tướng"
            >
              <img
                src={char.avatar_url}
                alt={member.character_name}
                loading="lazy"
                className={`${
                  compact ? "h-7 w-7" : "h-8 w-8"
                } rounded-lg object-cover group-hover:ring-2 ring-cyan-500 transition-all shrink-0`}
              />
            </div>
          ) : (
            <div
              className={`${
                compact ? "h-7 w-7 text-[10px]" : "h-8 w-8 text-[11px]"
              } rounded-lg bg-slate-800 text-white font-bold flex items-center justify-center shrink-0`}
            >
              {member.character_name.slice(0, 2)}
            </div>
          )}
          <span
            title={member.character_name}
            className={`font-bold text-slate-800 dark:text-slate-200 leading-tight min-w-0 break-words ${
              compact ? "text-[10.5px]" : "text-[11px] sm:text-xs"
            }`}
          >
            {formatShortCharName(member.character_name, compact ? 10 : 12)}
          </span>
        </div>

        {/* Bond & Set Gear Badges (Requirement 5) */}
        {hasEquipment && (
          <div className="pt-1 border-t border-slate-200/60 dark:border-slate-800/60 flex flex-col gap-1 text-[9.5px]">
            {bond && (
              <div
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/25 truncate"
                title={`Bond: ${bond.name}`}
              >
                {hideNsfwBonds ? (
                  <Shield className="h-3 w-3 shrink-0" />
                ) : bond.thumbnailUrl ? (
                  <img
                    src={bond.thumbnailUrl}
                    alt={bond.name}
                    loading="lazy"
                    className="h-3 w-3 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <span className="font-black text-[9px]">B:</span>
                )}
                <span className="truncate font-semibold">{bond.name}</span>
              </div>
            )}

            {gears.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {gears.map((gear, gIdx) => (
                  <div
                    key={`${gear!.id}-${gIdx}`}
                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/25 text-[9px] font-bold"
                    title={`Set: ${gear!.name} (${gear!.requires} món)`}
                  >
                    {gear!.icon ? (
                      <img
                        src={gear!.icon}
                        alt={gear!.name}
                        loading="lazy"
                        className="h-3 w-3 object-contain shrink-0"
                      />
                    ) : (
                      <span>{gear!.requires}M</span>
                    )}
                    <span className="truncate">{gear!.name}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Sub-tabs Selector */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 gap-4 text-xs font-bold overflow-x-auto scrollbar-none pb-0.5">
        <button
          type="button"
          onClick={() => setModSubTab("counters")}
          className={`pb-2.5 transition-colors relative whitespace-nowrap ${
            modSubTab === "counters"
              ? "text-rose-500 border-b-2 border-rose-500 font-black"
              : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          1. Kiểm Duyệt Counter ({countersList.length})
        </button>
        <button
          type="button"
          onClick={() => setModSubTab("empty_matchups")}
          className={`pb-2.5 transition-colors relative whitespace-nowrap ${
            modSubTab === "empty_matchups"
              ? "text-amber-500 border-b-2 border-amber-500 font-black"
              : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          2. Đội Thủ Trống ({emptyMatchups.length} bài)
        </button>
        <button
          type="button"
          onClick={() => setModSubTab("users")}
          className={`pb-2.5 transition-colors relative whitespace-nowrap ${
            modSubTab === "users"
              ? "text-indigo-500 border-b-2 border-indigo-500 font-black"
              : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          3. Quản Lý Thành Viên ({usersList.length})
        </button>
        <button
          type="button"
          onClick={() => setModSubTab("donations")}
          className={`pb-2.5 transition-colors relative whitespace-nowrap ${
            modSubTab === "donations"
              ? "text-emerald-500 border-b-2 border-emerald-500 font-black"
              : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          4. Duyệt Đóng Góp ({donationsList.filter((d) => !d.is_verified).length} chờ)
        </button>
        <button
          type="button"
          onClick={() => setModSubTab("challenges")}
          className={`pb-2.5 transition-colors relative whitespace-nowrap ${
            modSubTab === "challenges"
              ? "text-amber-500 border-b-2 border-amber-500 font-black"
              : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          4.3 Thử Thách &amp; Cấu Hình ({challengesList.filter((c) => c.status === "open").length} mở)
        </button>
      </div>

      {/* Sub-tab 1: Kiểm Duyệt Giải Pháp Counter */}
      {modSubTab === "counters" && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2 flex-wrap">
                <Swords className="h-4 w-4 text-rose-500" />
                <span>Danh Sách Counter Mới Nhất</span>
                <span className="px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 text-[11px] font-bold">
                  Hiển thị {filteredAndSortedCounters.length} / {countersList.length} bài
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Rà soát Đội Thủ vs Đội Công kèm Bond & Trang bị. Xóa bài rác sẽ tự
                động trừ điểm tác giả.
              </p>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              {hasCounterResettableState && (
                <button
                  type="button"
                  onClick={() => {
                    setCounterSearchTerm("");
                    setCounterModeFilter("all");
                    setCounterSortOption("newest");
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300 transition-colors"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Đặt lại</span>
                </button>
              )}
              <button
                type="button"
                onClick={fetchModerationCounters}
                disabled={loadingCounters}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                title="Làm mới"
              >
                <RefreshCw
                  className={`h-4 w-4 ${loadingCounters ? "animate-spin" : ""}`}
                />
              </button>
            </div>
          </div>

          {/* Thanh công cụ Tìm kiếm + Lọc Chế độ + Sắp xếp */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="relative flex-1">
              <Search className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Tìm tên tướng (thủ/công), tác giả, ghi chú, tag..."
                value={counterSearchTerm}
                onChange={(e) => setCounterSearchTerm(e.target.value)}
                className="w-full h-9 pl-8 pr-3 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-rose-500"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2">
              {/* Bộ lọc chế độ TẤT CẢ / GVG / ARENA */}
              <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                {(["all", "GVG", "Arena"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setCounterModeFilter(m)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all ${
                      counterModeFilter === m
                        ? "bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 shadow-xs"
                        : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                    }`}
                  >
                    {m === "all" ? "Tất cả" : m}
                  </button>
                ))}
              </div>

              <CustomSelect
                value={counterSortOption}
                onChange={(val) => setCounterSortOption(val as SortOption)}
                icon={<ArrowUpDown className="h-3 w-3" />}
                ariaLabel="Sắp xếp bài counter"
                size="sm"
                align="right"
                options={[
                  { value: "newest", label: "Mới nhất" },
                  { value: "oldest", label: "Cũ nhất" },
                  { value: "most_votes", label: "Nhiều lượt thích nhất" },
                  { value: "least_votes", label: "Ít lượt thích nhất" },
                ]}
              />
            </div>
          </div>

          {loadingCounters ? (
            <div className="py-12 flex justify-center text-slate-400">
              <Loader2 className="h-6 w-6 animate-spin text-rose-500" />
            </div>
          ) : filteredAndSortedCounters.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400 italic">
              Không tìm thấy bài giải pháp counter nào phù hợp.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800/80">
                <span>
                  Đang hiển thị{" "}
                  <strong className="text-slate-600 dark:text-slate-300">
                    {Math.min(counterVisibleCount, filteredAndSortedCounters.length)}
                  </strong>{" "}
                  / {filteredAndSortedCounters.length} bài
                </span>
              </div>
              {filteredAndSortedCounters
                .slice(0, counterVisibleCount)
                .map((c) => {
                const author = c.profiles;
                const authorName =
                  author?.ingame_name ||
                  author?.display_name ||
                  "Thành viên cộng đồng";
                const defTeam = c.defense_team || [];
                const offTeam = c.counter_team || [];
                const isArenaMatchup =
                  (c.mode || "GVG").toUpperCase() === "ARENA" ||
                  defTeam.length > 3 ||
                  offTeam.length > 3;
                const teamGridClass = isArenaMatchup
                  ? "grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2"
                  : "grid grid-cols-3 gap-1.5 sm:gap-2";

                return (
                  <div
                    key={c.id}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 space-y-3 text-xs"
                  >
                    {/* Header Thẻ: Tác giả, Votes, Thời gian & Nút Xóa */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800/80 pb-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <UserAvatar
                          src={getUserAvatar(author)}
                          name={authorName}
                          sizeClass="h-7 w-7"
                          textClass="text-[10px]"
                          className="border border-slate-300 dark:border-slate-700"
                        />
                        <div className="min-w-0">
                          <span className="font-bold text-slate-900 dark:text-white truncate block">
                            {authorName}
                          </span>
                          <span className="text-[10px] text-slate-400 whitespace-nowrap block">
                            {c.created_at
                              ? new Date(c.created_at).toLocaleDateString(
                                  "vi-VN"
                                )
                              : "Gần đây"}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase border whitespace-nowrap ${
                            (c.mode || "GVG").toUpperCase() === "ARENA"
                              ? "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20"
                              : "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20"
                          }`}
                        >
                          {(c.mode || "GVG").toUpperCase() === "ARENA"
                            ? "Arena"
                            : "GVG"}
                        </span>
                        <span className="px-2.5 py-1 rounded-lg bg-cyan-500/10 text-cyan-500 font-bold border border-cyan-500/20 text-xs whitespace-nowrap">
                          👍 {c.votes ?? 0} lượt thích
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteCounterPrompt(c)}
                          className="px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-400 border border-rose-500/30 font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Xóa Bài Rác</span>
                        </button>
                      </div>
                    </div>

                    {/* Đối Đầu Trực Quan: Đội Thủ VS Đội Công kèm Bond & Gear (Requirement 5) */}
                    <div className="grid grid-cols-1 lg:grid-cols-11 gap-3 items-center bg-white dark:bg-slate-900 p-2.5 sm:p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                      {/* Cột Trái: Đội Thủ (5 cols) */}
                      <div className="lg:col-span-5 space-y-1.5 min-w-0">
                        <span className="text-[10.5px] font-black uppercase text-rose-500 tracking-wider block">
                          🛡️ Đội Hình Thủ ({defTeam.length} tướng)
                        </span>
                        <div className={teamGridClass}>
                          {defTeam.length > 0 ? (
                            defTeam.map((member, i) =>
                              renderCharacterCardWithEquipment(
                                member,
                                `def-${c.id}-${i}`,
                                isArenaMatchup
                              )
                            )
                          ) : (
                            <span className="col-span-full text-slate-400 italic text-[11px]">
                              Chưa rõ đội hình
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Cột Giữa: VS Badge (1 col) */}
                      <div className="lg:col-span-1 flex justify-center py-0.5 lg:py-0">
                        <span className="px-2 py-1 rounded-lg bg-gradient-to-r from-rose-500 to-cyan-500 text-white font-black text-xs shadow-md">
                          VS
                        </span>
                      </div>

                      {/* Cột Phải: Đội Công (5 cols) */}
                      <div className="lg:col-span-5 space-y-1.5 min-w-0">
                        <span className="text-[10.5px] font-black uppercase text-cyan-500 tracking-wider block">
                          ⚔️ Đội Giải Mã Công ({offTeam.length} tướng)
                        </span>
                        <div className={teamGridClass}>
                          {offTeam.length > 0 ? (
                            offTeam.map((member, i) =>
                              renderCharacterCardWithEquipment(
                                member,
                                `off-${c.id}-${i}`,
                                isArenaMatchup
                              )
                            )
                          ) : (
                            <span className="col-span-full text-slate-400 italic text-[11px]">
                              Chưa ghi nhận tướng
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Ghi chú chiến thuật */}
                    <div className="p-2.5 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800/80 space-y-1">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">
                          Ghi chú chiến thuật:
                        </span>
                        {Array.isArray(c.tags) && c.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {c.tags.map((t) => (
                              <span
                                key={t}
                                className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
                              >
                                #{t}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <p className="text-slate-700 dark:text-slate-300 break-words leading-relaxed">
                        {c.note ? (
                          c.note
                        ) : (
                          <span className="italic text-slate-400">
                            Không có ghi chú
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                );
              })}

              {counterVisibleCount < filteredAndSortedCounters.length && (
                <div className="pt-2 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setCounterVisibleCount((prev) => prev + 15)}
                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors"
                  >
                    Xem thêm ({filteredAndSortedCounters.length - counterVisibleCount} bài còn lại)
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Sub-tab 2: Đội Thủ Trống (0 giải pháp) - Requirement 6 */}
      {modSubTab === "empty_matchups" && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-amber-500" />
                Đội Hình Thủ Trống ({emptyMatchups.length} đội 0 giải pháp)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Các đề bài phòng thủ không có bài counter nào (do nhập nhầm hoặc
                bài giải mã đã bị xóa). Dọn dẹp để làm sạch Meta Tier List.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="h-3.5 w-3.5 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Tìm theo tên tướng thủ..."
                  value={emptyMatchupSearch}
                  onChange={(e) => setEmptyMatchupSearch(e.target.value)}
                  className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white w-52 sm:w-64"
                />
              </div>

              <button
                type="button"
                onClick={fetchEmptyMatchups}
                disabled={loadingEmptyMatchups}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                title="Làm mới"
              >
                <RefreshCw
                  className={`h-4 w-4 ${
                    loadingEmptyMatchups ? "animate-spin" : ""
                  }`}
                />
              </button>
            </div>
          </div>

          {loadingEmptyMatchups ? (
            <div className="py-12 flex justify-center text-slate-400">
              <Loader2 className="h-6 w-6 animate-spin text-amber-500" />
            </div>
          ) : emptyMatchups.length === 0 ? (
            <div className="py-12 text-center text-xs text-emerald-500 font-semibold">
              ✓ Tuyệt vời! Không có đội hình thủ nào bị bỏ trống. Toàn bộ các đề
              bài phòng thủ đều có giải pháp.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {emptyMatchups
                .filter((item) => {
                  if (!emptyMatchupSearch.trim()) return true;
                  const names = item.defense_team
                    .map((m) => m.character_name)
                    .join(" ")
                    .toLowerCase();
                  return names.includes(
                    emptyMatchupSearch.toLowerCase().trim()
                  );
                })
                .map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 space-y-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {item.mode === "arena" ? "Arena 4v4" : "GVG 3v3"}
                        </span>
                        <span className="text-[11px] font-mono text-slate-400">
                          #{item.id.slice(0, 8)}
                        </span>
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                        0 Giải Pháp
                      </span>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      {item.defense_team.map((m, idx) => {
                        const charData = characterMap.get(
                          m.character_name.toLowerCase().trim()
                        );
                        return (
                          <div
                            key={idx}
                            className="flex items-center gap-1.5 px-2 py-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs"
                          >
                            {charData?.avatar_url ? (
                              <img
                                src={charData.avatar_url}
                                alt={m.character_name}
                                className="h-6 w-6 rounded-md object-cover"
                              />
                            ) : (
                              <div className="h-6 w-6 rounded-md bg-slate-800 text-[10px] text-white font-bold flex items-center justify-center">
                                {m.character_name.slice(0, 2)}
                              </div>
                            )}
                            <span
                              title={m.character_name}
                              className="font-bold text-[11px] text-slate-800 dark:text-slate-200 truncate max-w-[80px]"
                            >
                              {formatShortCharName(m.character_name)}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800/60 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-col gap-0.5 text-[10px]">
                        <span className="font-semibold text-slate-600 dark:text-slate-300">
                          Người tạo:{" "}
                          <span className="text-indigo-600 dark:text-indigo-400">
                            {item.author_id
                              ? getPublicDisplayName(item.author || { id: item.author_id })
                              : "Không rõ"}
                          </span>
                        </span>
                        <span className="text-slate-400">
                          Tạo lúc:{" "}
                          {item.created_at
                            ? new Date(item.created_at).toLocaleDateString(
                                "vi-VN"
                              )
                            : "Không rõ"}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handlePromptDeleteEmptyMatchup(item)}
                        className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-400 border border-rose-500/30 flex items-center gap-1 transition-colors"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Xóa Đội Thủ Trống</span>
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {/* Sub-tab 3: Quản Lý Thành Viên & Vinh Danh (Khóa tự hạ quyền) */}
      {modSubTab === "users" && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2 flex-wrap">
                <Users className="h-4 w-4 text-indigo-500" />
                <span>Danh Sách Thành Viên ({usersList.length})</span>
                <span className="px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 text-[11px] font-bold">
                  Hiển thị {filteredAndSortedUsers.length} / {usersList.length} thành viên
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Phân quyền Admin / Contributor / Viewer và thiết lập danh hiệu
                vinh danh cá nhân
              </p>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              {hasUserResettableState && (
                <button
                  type="button"
                  onClick={() => {
                    setUserSearch("");
                    setUserRoleFilter("all");
                    setUserUidFilter("all");
                    setUserPenaltyFilter("all");
                    setUserSortBy("newest");
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300 transition-colors"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Đặt lại</span>
                </button>
              )}
              <button
                type="button"
                onClick={fetchUsers}
                disabled={loadingUsers}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                title="Làm mới"
              >
                <RefreshCw
                  className={`h-4 w-4 ${loadingUsers ? "animate-spin" : ""}`}
                />
              </button>
            </div>
          </div>

          {/* Dải thống kê cơ cấu phân quyền */}
          <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mr-1">
              Cơ cấu thành viên:
            </span>
            <span className="px-2.5 py-0.5 rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 text-[11px] font-bold">
              {userRoleStats.admin} Admin
            </span>
            <span className="text-slate-300 dark:text-slate-700">•</span>
            <span className="px-2.5 py-0.5 rounded-md bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20 text-[11px] font-bold">
              {userRoleStats.contributor} Contributor
            </span>
            <span className="text-slate-300 dark:text-slate-700">•</span>
            <span className="px-2.5 py-0.5 rounded-md bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-300/70 dark:border-slate-700 text-[11px] font-bold">
              {userRoleStats.viewer} Viewer
            </span>
          </div>

          {/* Thanh Tìm kiếm + Bộ lọc + Sắp xếp Thành viên */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            <div className="relative col-span-2 sm:col-span-3 lg:col-span-2">
              <Search className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Tìm tên hiển thị, IGN, UID..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                className="w-full h-9 pl-8 pr-3 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <CustomSelect
              value={userRoleFilter}
              onChange={(val) =>
                setUserRoleFilter(
                  val as "all" | "admin" | "contributor" | "viewer"
                )
              }
              ariaLabel="Lọc theo phân quyền"
              size="sm"
              className="w-full"
              options={[
                { value: "all", label: "Quyền: Tất cả" },
                { value: "admin", label: "Admin" },
                { value: "contributor", label: "Contributor" },
                { value: "viewer", label: "Viewer" },
              ]}
            />

            <CustomSelect
              value={userUidFilter}
              onChange={(val) =>
                setUserUidFilter(val as "all" | "linked" | "unlinked")
              }
              ariaLabel="Lọc theo liên kết UID"
              size="sm"
              className="w-full"
              options={[
                { value: "all", label: "UID: Tất cả" },
                { value: "linked", label: "Đã liên kết" },
                { value: "unlinked", label: "Chưa liên kết" },
              ]}
            />

            <CustomSelect
              value={userPenaltyFilter}
              onChange={(val) =>
                setUserPenaltyFilter(val as "all" | "penalized" | "clean")
              }
              ariaLabel="Lọc theo điểm phạt"
              size="sm"
              className="w-full"
              options={[
                { value: "all", label: "Phạt: Tất cả" },
                { value: "penalized", label: "Có điểm phạt (> 0đ)" },
                { value: "clean", label: "Không bị phạt (0đ)" },
              ]}
            />

            <CustomSelect
              value={userSortBy}
              onChange={(val) =>
                setUserSortBy(
                  val as
                    | "name_asc"
                    | "role_desc"
                    | "penalty_desc"
                    | "newest"
                    | "oldest"
                )
              }
              icon={<ArrowUpDown className="h-3 w-3" />}
              ariaLabel="Sắp xếp thành viên"
              size="sm"
              align="right"
              className="w-full"
              options={[
                { value: "name_asc", label: "Tên A → Z" },
                { value: "role_desc", label: "Quyền (Admin → Viewer)" },
                { value: "penalty_desc", label: "Điểm phạt cao → thấp" },
                { value: "newest", label: "Mới tham gia" },
                { value: "oldest", label: "Tham gia lâu nhất" },
              ]}
            />
          </div>

          {loadingUsers ? (
            <div className="py-12 flex justify-center text-slate-400">
              <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
            </div>
          ) : filteredAndSortedUsers.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400 italic">
              Không có thành viên nào khớp với bộ lọc hiện tại.
            </div>
          ) : (
            <>
              {/* Mobile Card View (< md) */}
              <div className="md:hidden space-y-3">
                {filteredAndSortedUsers.map((userItem) => {
                  const isCurrentAdmin = Boolean(
                    currentUser && currentUser.id === userItem.id
                  );
                  const isSaving = savingUserId === userItem.id;

                  return (
                    <div
                      key={userItem.id}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 space-y-3 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <UserAvatar
                            src={getUserAvatar(userItem)}
                            name={userItem.display_name || "A"}
                            sizeClass="h-9 w-9"
                            textClass="text-xs"
                          />
                          <div className="min-w-0">
                            <span className="font-bold text-slate-900 dark:text-white block truncate">
                              {userItem.display_name || "Ẩn danh"}
                            </span>
                            {isCurrentAdmin && (
                              <span className="text-[10px] text-rose-500 font-bold block">
                                (Tài khoản của bạn)
                              </span>
                            )}
                            <div className="mt-1 font-mono text-[11px]">
                              {userItem.player_id ? (
                                <PlayerIdBadge playerId={userItem.player_id} />
                              ) : (
                                <span className="text-slate-400 italic">
                                  Chưa liên kết UID
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <span
                          className={`px-2 py-0.5 rounded-md font-mono font-bold text-[11px] shrink-0 ${
                            userItem.penalty_points
                              ? "bg-rose-500/10 text-rose-500 border border-rose-500/20"
                              : "bg-slate-200/70 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                          }`}
                        >
                          Phạt:{" "}
                          {userItem.penalty_points
                            ? `-${userItem.penalty_points}đ`
                            : "0đ"}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-2">
                        <div>
                          <label className="block text-[10.5px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                            Phân quyền
                          </label>
                          <CustomSelect
                            value={userItem.role || "viewer"}
                            disabled={isCurrentAdmin || isSaving}
                            onChange={(val) =>
                              handleUpdateUserRole(userItem.id!, val)
                            }
                            ariaLabel={`Phân quyền cho ${userItem.display_name || "thành viên"}`}
                            size="sm"
                            className="w-full"
                            title={
                              isCurrentAdmin
                                ? "Khóa an toàn: Bạn không thể tự hạ quyền của chính mình"
                                : undefined
                            }
                            buttonClassName={
                              isCurrentAdmin
                                ? "!bg-slate-100 dark:!bg-slate-800 !text-rose-500 !border-rose-500/30 !font-bold"
                                : undefined
                            }
                            options={[
                              { value: "viewer", label: "Viewer (Thành viên)" },
                              {
                                value: "contributor",
                                label: "Contributor (Đóng góp)",
                              },
                              { value: "admin", label: "Admin (Quản trị)" },
                            ]}
                          />
                        </div>

                        <div>
                          <label className="block text-[10.5px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                            Danh hiệu vinh danh (nhập & bấm ra ngoài để lưu)
                          </label>
                          <input
                            type="text"
                            defaultValue={userItem.custom_title || ""}
                            placeholder="VD: Đại Thần GVG..."
                            onBlur={(e) => {
                              if (
                                e.target.value !==
                                (userItem.custom_title || "")
                              ) {
                                handleUpdateUserTitle(
                                  userItem.id!,
                                  e.target.value
                                );
                              }
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 text-xs"
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800/70">
                        {isSaving ? (
                          <span className="text-[11px] text-indigo-500 font-semibold flex items-center gap-1.5">
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>Đang lưu...</span>
                          </span>
                        ) : (
                          <span className="text-[11px] text-emerald-500 font-semibold flex items-center gap-1">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>OK</span>
                          </span>
                        )}

                        {!isCurrentAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDeleteUserAccount(userItem)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-600 text-rose-600 hover:text-white dark:text-rose-400 dark:hover:text-white border border-rose-500/30 text-[11px] font-bold transition-colors"
                            title="Xóa vĩnh viễn tài khoản thành viên này"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>Xóa tài khoản</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table View (md+) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
                  <thead className="bg-slate-100/70 dark:bg-slate-800/50 text-[11px] uppercase font-bold text-slate-400 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="py-2.5 px-3">Thành viên</th>
                      <th className="py-2.5 px-3">UID / In-Game</th>
                      <th className="py-2.5 px-3">Phân quyền</th>
                      <th className="py-2.5 px-3">Danh hiệu vinh danh</th>
                      <th className="py-2.5 px-3">Điểm phạt</th>
                      <th className="py-2.5 px-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                    {filteredAndSortedUsers.map((userItem) => {
                      const isCurrentAdmin = Boolean(
                        currentUser && currentUser.id === userItem.id
                      );
                      const isSaving = savingUserId === userItem.id;

                      return (
                        <tr
                          key={userItem.id}
                          className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors"
                        >
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-2">
                              <UserAvatar
                                src={getUserAvatar(userItem)}
                                name={userItem.display_name || "A"}
                                sizeClass="h-7 w-7"
                                textClass="text-[10px]"
                              />
                              <div className="min-w-0">
                                <span className="font-bold text-slate-900 dark:text-white block truncate max-w-[120px]">
                                  {userItem.display_name || "Ẩn danh"}
                                </span>
                                {isCurrentAdmin && (
                                  <span className="text-[9.5px] text-rose-500 font-bold block">
                                    (Tài khoản của bạn)
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="py-2.5 px-3 font-mono text-[11px]">
                            {userItem.player_id ? (
                              <PlayerIdBadge playerId={userItem.player_id} />
                            ) : (
                              <span className="text-slate-400 italic">
                                Chưa liên kết
                              </span>
                            )}
                          </td>

                          <td className="py-2.5 px-3">
                            <CustomSelect
                              value={userItem.role || "viewer"}
                              disabled={isCurrentAdmin || isSaving}
                              onChange={(val) =>
                                handleUpdateUserRole(userItem.id!, val)
                              }
                              ariaLabel={`Phân quyền cho ${userItem.display_name || "thành viên"}`}
                              size="sm"
                              className="w-44"
                              title={
                                isCurrentAdmin
                                  ? "Khóa an toàn: Bạn không thể tự hạ quyền của chính mình"
                                  : undefined
                              }
                              buttonClassName={
                                isCurrentAdmin
                                  ? "!bg-slate-100 dark:!bg-slate-800 !text-rose-500 !border-rose-500/30 !font-bold"
                                  : undefined
                              }
                              options={[
                                { value: "viewer", label: "Viewer (Thành viên)" },
                                {
                                  value: "contributor",
                                  label: "Contributor (Đóng góp)",
                                },
                                { value: "admin", label: "Admin (Quản trị)" },
                              ]}
                            />
                          </td>

                          <td className="py-2.5 px-3">
                            <input
                              type="text"
                              defaultValue={userItem.custom_title || ""}
                              placeholder="VD: Đại Thần GVG..."
                              onBlur={(e) => {
                                if (
                                  e.target.value !==
                                  (userItem.custom_title || "")
                                ) {
                                  handleUpdateUserTitle(
                                    userItem.id!,
                                    e.target.value
                                  );
                                }
                              }}
                              className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 text-xs w-44"
                            />
                          </td>

                          <td className="py-2.5 px-3 font-mono font-bold text-rose-500">
                            {userItem.penalty_points
                              ? `-${userItem.penalty_points}đ`
                              : "0đ"}
                          </td>

                          <td className="py-2.5 px-3 text-right">
                            <div className="flex items-center justify-end gap-2">
                              {isSaving ? (
                                <Loader2 className="h-4 w-4 animate-spin inline-block text-indigo-500" />
                              ) : (
                                <span className="text-[11px] text-emerald-500 font-semibold flex items-center gap-1">
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  <span>OK</span>
                                </span>
                              )}

                              {!isCurrentAdmin && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteUserAccount(userItem)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-600 text-rose-600 hover:text-white dark:text-rose-400 dark:hover:text-white border border-rose-500/30 text-[11px] font-bold transition-colors"
                                  title="Xóa vĩnh viễn tài khoản thành viên này"
                                >
                                  <Trash2 className="h-3 w-3" />
                                  <span>Xóa</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* Sub-tab 4: Duyệt Đóng Góp (Donations) */}
      {modSubTab === "donations" && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <HeartHandshake className="h-4 w-4 text-emerald-500" />
                Quản Lý & Duyệt Đóng Góp Bảng Vàng ({donationsList.length})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Xác nhận giao dịch thật để hiển thị vinh danh công khai tại trang Ủng Hộ (/donate).
              </p>
            </div>
            <button
              type="button"
              onClick={fetchDonations}
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 self-start sm:self-auto transition-colors"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingDonations ? "animate-spin" : ""}`}
              />
              <span>Làm mới</span>
            </button>
          </div>

          {loadingDonations ? (
            <div className="py-12 flex justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-emerald-500" />
            </div>
          ) : donationsList.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-sm">
              Chưa có đơn đóng góp nào trong hệ thống.
            </div>
          ) : (
            <div className="space-y-6">
              {/* Chờ duyệt */}
              <div className="space-y-3">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5" />
                  Đơn Chờ Duyệt ({donationsList.filter((d) => !d.is_verified).length})
                </h4>

                {donationsList.filter((d) => !d.is_verified).length === 0 ? (
                  <div className="p-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-400 text-center">
                    Không có đơn nào đang chờ duyệt.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {donationsList
                      .filter((d) => !d.is_verified)
                      .map((donation) => {
                        const isBusy = processingDonationId === donation.id;
                        return (
                          <div
                            key={donation.id}
                            className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/5 flex flex-col justify-between gap-3"
                          >
                            <div className="space-y-2">
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                                    {donation.donor_name}
                                  </div>
                                  <div className="text-[11px] text-slate-400">
                                    {donation.created_at
                                      ? new Date(donation.created_at).toLocaleString("vi-VN")
                                      : "Không rõ thời gian"}
                                  </div>
                                </div>
                                <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-300 font-mono font-extrabold text-xs border border-amber-500/30">
                                  {Number(donation.amount || 0).toLocaleString("vi-VN")}đ
                                </span>
                              </div>
                              <div className="flex flex-col gap-1.5 pt-1">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  {donation.user_id ? (
                                    <span className="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 border border-cyan-500/30 text-[10px] font-bold">
                                      Đã gắn:{" "}
                                      {userProfileMap.get(donation.user_id)
                                        ? getPublicDisplayName(userProfileMap.get(donation.user_id))
                                        : `#${donation.user_id.slice(0, 6).toUpperCase()}`}
                                    </span>
                                  ) : (
                                    <span className="px-2 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-300/60 dark:border-slate-700 text-[10px] font-semibold">
                                      Chưa gắn tài khoản
                                    </span>
                                  )}
                                </div>
                                <CustomSelect
                                  disabled={isBusy}
                                  value={donation.user_id || ""}
                                  onChange={(val) =>
                                    handleUpdateDonationUser(donation.id, val)
                                  }
                                  ariaLabel="Liên kết thành viên cho đơn ủng hộ"
                                  size="sm"
                                  className="w-full"
                                  options={[
                                    {
                                      value: "",
                                      label: "-- Chưa liên kết thành viên --",
                                    },
                                    ...sortedUsersForDropdown.map((u) => ({
                                      value: u.id || "",
                                      label: `${getPublicDisplayName(u)}${
                                        u.display_name ? ` (${u.display_name})` : ""
                                      }${u.guild_name ? ` [${u.guild_name}]` : ""}`,
                                    })),
                                  ]}
                                />
                              </div>
                              {donation.message && (
                                <p className="text-xs text-slate-600 dark:text-slate-300 italic bg-white/60 dark:bg-slate-950/60 px-3 py-2 rounded-lg border border-slate-200/70 dark:border-slate-800/70">
                                  &ldquo;{donation.message}&rdquo;
                                </p>
                              )}
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-2 border-t border-amber-500/15">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleDeleteDonationPrompt(donation)}
                                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/30 flex items-center gap-1 transition-colors disabled:opacity-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>Xóa đơn</span>
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleApproveDonation(donation)}
                                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-1.5 shadow-sm transition-colors disabled:opacity-50"
                              >
                                {isBusy ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Check className="h-3.5 w-3.5" />
                                )}
                                <span>Duyệt lên Bảng Vàng</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>

              {/* Đã duyệt */}
              <div className="space-y-3">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Đã Duyệt Lên Bảng Vàng ({donationsList.filter((d) => d.is_verified).length})
                </h4>

                {donationsList.filter((d) => d.is_verified).length === 0 ? (
                  <div className="p-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-400 text-center">
                    Chưa có đơn đóng góp nào được duyệt.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {donationsList
                      .filter((d) => d.is_verified)
                      .map((donation) => {
                        const isBusy = processingDonationId === donation.id;
                        return (
                        <div
                          key={donation.id}
                          className="p-4 rounded-xl border border-emerald-500/20 bg-emerald-500/5 flex flex-col justify-between gap-3"
                        >
                          <div className="space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                                  <span>{donation.donor_name}</span>
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold">
                                    Đã duyệt
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-400">
                                  {donation.created_at
                                    ? new Date(donation.created_at).toLocaleString("vi-VN")
                                    : "Không rõ thời gian"}
                                </div>
                              </div>
                              <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 font-mono font-extrabold text-xs border border-emerald-500/30">
                                {Number(donation.amount || 0).toLocaleString("vi-VN")}đ
                              </span>
                            </div>
                            <div className="flex flex-col gap-1.5 pt-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {donation.user_id ? (
                                  <span className="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 border border-cyan-500/30 text-[10px] font-bold">
                                    Đã gắn:{" "}
                                    {userProfileMap.get(donation.user_id)
                                      ? getPublicDisplayName(userProfileMap.get(donation.user_id))
                                      : `#${donation.user_id.slice(0, 6).toUpperCase()}`}
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-300/60 dark:border-slate-700 text-[10px] font-semibold">
                                    Chưa gắn tài khoản
                                  </span>
                                )}
                              </div>
                              <CustomSelect
                                disabled={isBusy}
                                value={donation.user_id || ""}
                                onChange={(val) =>
                                  handleUpdateDonationUser(donation.id, val)
                                }
                                ariaLabel="Liên kết thành viên cho đơn đã duyệt"
                                size="sm"
                                className="w-full"
                                options={[
                                  {
                                    value: "",
                                    label: "-- Chưa liên kết thành viên --",
                                  },
                                  ...sortedUsersForDropdown.map((u) => ({
                                    value: u.id || "",
                                    label: `${getPublicDisplayName(u)}${
                                      u.display_name ? ` (${u.display_name})` : ""
                                    }${u.guild_name ? ` [${u.guild_name}]` : ""}`,
                                  })),
                                ]}
                              />
                            </div>
                            {donation.message && (
                              <p className="text-xs text-slate-600 dark:text-slate-300 italic bg-white/60 dark:bg-slate-950/60 px-3 py-2 rounded-lg border border-slate-200/70 dark:border-slate-800/70">
                                &ldquo;{donation.message}&rdquo;
                              </p>
                            )}
                          </div>

                          <div className="flex items-center justify-end pt-2 border-t border-emerald-500/15">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDeleteDonationPrompt(donation)}
                              className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/30 flex items-center gap-1 transition-colors disabled:opacity-50"
                            >
                              <Trash2 className="h-3 w-3" />
                              <span>Xóa đơn</span>
                            </button>
                          </div>
                        </div>
                        );
                      })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Sub-tab 4.3: Thử Thách & Cấu Hình */}
      {modSubTab === "challenges" && (
        <div className="space-y-4">
          {/* Phần A: Cấu hình Động (system_settings.challenge_config) */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Sliders className="h-4 w-4 text-cyan-500 shrink-0" />
                  <span>Cấu Hình Động Hệ Thống Thử Thách</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Thay đổi có hiệu lực ngay trên toàn bộ trang Thử Thách và luồng tính điểm.
                </p>
              </div>
              <button
                type="button"
                disabled={savingChallengeConfig || loadingChallengeConfig}
                onClick={handleSaveChallengeConfig}
                className="min-h-[36px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 px-3.5 py-1.5 text-xs font-bold text-white transition disabled:opacity-50 self-start sm:self-auto whitespace-nowrap"
              >
                {savingChallengeConfig ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                ) : (
                  <Save className="h-3.5 w-3.5 shrink-0" />
                )}
                <span>Lưu Cấu Hình</span>
              </button>
            </div>

            {loadingChallengeConfig ? (
              <div className="py-4 flex justify-center">
                <Loader2 className="h-5 w-5 animate-spin text-cyan-500" />
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    Giới hạn kèo mở / người
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={challengeConfigDraft.max_open_per_user}
                    onChange={(e) =>
                      setChallengeConfigDraft((prev) => ({
                        ...prev,
                        max_open_per_user: Math.max(1, Number(e.target.value) || 1),
                      }))
                    }
                    className="w-full min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs font-bold text-slate-900 dark:text-white outline-none focus:border-cyan-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    Giới hạn tạo mới / ngày / người
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={challengeConfigDraft.max_daily_per_user}
                    onChange={(e) =>
                      setChallengeConfigDraft((prev) => ({
                        ...prev,
                        max_daily_per_user: Math.max(1, Number(e.target.value) || 1),
                      }))
                    }
                    className="w-full min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs font-bold text-slate-900 dark:text-white outline-none focus:border-cyan-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    Điểm phạt spam mặc định
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={5}
                    value={challengeConfigDraft.default_spam_penalty}
                    onChange={(e) =>
                      setChallengeConfigDraft((prev) => ({
                        ...prev,
                        default_spam_penalty: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="w-full min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs font-bold text-rose-600 dark:text-rose-400 outline-none focus:border-cyan-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    Mốc người cần giải bật x3
                  </label>
                  <input
                    type="number"
                    min={2}
                    value={challengeConfigDraft.x3_boost_threshold}
                    onChange={(e) =>
                      setChallengeConfigDraft((prev) => ({
                        ...prev,
                        x3_boost_threshold: Math.max(2, Number(e.target.value) || 2),
                      }))
                    }
                    className="w-full min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs font-bold text-amber-600 dark:text-amber-400 outline-none focus:border-cyan-500"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Phần B: Danh sách & Kiểm duyệt Thử Thách */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
                  <Flame className="h-4 w-4 text-amber-500 shrink-0" />
                  <span>Danh Sách Thử Thách Cộng Đồng</span>
                  <span className="px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 text-[11px] font-bold">
                    Hiển thị {visibleChallenges.length} / {filteredChallenges.length} thử thách
                  </span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Rà soát đội hình phòng thủ, mô tả yêu cầu và xử lý thử thách rác/spam.
                </p>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-auto">
                {(challengeSearch.trim() !== "" ||
                  challengeStatusFilter !== "all" ||
                  challengeModeFilter !== "all") && (
                  <button
                    type="button"
                    onClick={() => {
                      setChallengeSearch("");
                      setChallengeStatusFilter("all");
                      setChallengeModeFilter("all");
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300 transition-colors"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Đặt lại</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={fetchAdminChallengesAndConfig}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${loadingChallenges ? "animate-spin" : ""}`}
                  />
                  <span>Làm mới</span>
                </button>
              </div>
            </div>

            {/* Bộ lọc */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <div className="sm:col-span-6 relative">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={challengeSearch}
                  onChange={(e) => setChallengeSearch(e.target.value)}
                  placeholder="Tìm tướng phòng thủ, tác giả hoặc ghi chú..."
                  className="w-full min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-white outline-none focus:border-cyan-500"
                />
              </div>

              <div className="sm:col-span-3">
                <CustomSelect
                  value={challengeStatusFilter}
                  onChange={(val) =>
                    setChallengeStatusFilter(val as "all" | "open" | "solved" | "closed")
                  }
                  ariaLabel="Lọc theo trạng thái thử thách"
                  size="sm"
                  className="w-full"
                  options={[
                    { value: "all", label: "Trạng thái: Tất cả" },
                    { value: "open", label: "Đang mở" },
                    { value: "solved", label: "Đã giải" },
                    { value: "closed", label: "Đã đóng" },
                  ]}
                />
              </div>

              <div className="sm:col-span-3">
                <CustomSelect
                  value={challengeModeFilter}
                  onChange={(val) =>
                    setChallengeModeFilter(val as "all" | "GVG" | "Arena")
                  }
                  ariaLabel="Lọc theo chế độ thử thách"
                  size="sm"
                  className="w-full"
                  options={[
                    { value: "all", label: "Chế độ: Tất cả" },
                    { value: "GVG", label: "GVG (3v3)" },
                    { value: "Arena", label: "Arena (4v4)" },
                  ]}
                />
              </div>
            </div>

            {loadingChallenges ? (
              <div className="py-10 flex justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-amber-500" />
              </div>
            ) : visibleChallenges.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                Không có thử thách nào khớp bộ lọc.
              </div>
            ) : (
              <div className="space-y-3">
                {visibleChallenges.map((item) => {
                  const totalNeeds = 1 + (item.boosts_count || 0);
                  const multiplier =
                    item.reward_multiplier ||
                    (totalNeeds >= (challengeConfig.x3_boost_threshold || 3) ? 3 : 2);
                  const authorName = getPublicDisplayName(item.authorProfile);
                  const solverName = item.solverProfile
                    ? getPublicDisplayName(item.solverProfile)
                    : null;
                  const isBusy = deletingChallengeId === item.id;
                  const isArena = item.mode === "arena";

                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5 space-y-3"
                    >
                      {/* Top Header */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-black uppercase border ${
                              isArena
                                ? "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/25"
                                : "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/25"
                            }`}
                          >
                            {isArena ? "Arena" : "GVG"}
                          </span>

                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                              item.status === "open"
                                ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30"
                                : item.status === "solved"
                                ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                                : "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-300 dark:border-slate-700"
                            }`}
                          >
                            {item.status === "open"
                              ? "Đang mở"
                              : item.status === "solved"
                              ? "Đã giải"
                              : "Đã đóng"}
                          </span>

                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-black border ${
                              multiplier === 3
                                ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/25"
                                : "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/25"
                            }`}
                          >
                            x{multiplier} • {totalNeeds} cần giải
                          </span>
                        </div>

                        <span className="text-[11px] text-slate-400 whitespace-nowrap">
                          {new Date(item.created_at).toLocaleString("vi-VN")}
                        </span>
                      </div>

                      {/* Defense Team Compact Flex-Wrap (đồng bộ kích thước gọn như /challenges) */}
                      <div className="flex flex-wrap items-center gap-2">
                        {item.defense_team.map((member, mIdx) => {
                          const fromJson = findCharacterByName(member.character_name);
                          const fromMap = characterMap.get(
                            member.character_name.toLowerCase().trim()
                          );
                          const resolvedChar: Character = fromJson
                            ? fromJson
                            : {
                                id: fromMap?.id || `ch-${member.character_name}-${mIdx}`,
                                name: member.character_name,
                                element: (fromMap?.element as Character["element"]) || "Flame",
                                role: (fromMap?.role as Character["role"]) || "Warrior",
                                rarity: (Number(fromMap?.rarity || 5) as 3 | 4 | 5),
                                stars: (Number(fromMap?.rarity || 5) as 3 | 4 | 5),
                                avatarUrl: fromMap?.avatar_url || "",
                              };

                          return (
                            <CharacterCard
                              key={`ch-${item.id}-def-${mIdx}`}
                              character={resolvedChar}
                              bond={member.bond_id || null}
                              gears={member.gears || []}
                              isDraggable={false}
                              size="sm"
                            />
                          );
                        })}
                      </div>

                      {/* Note */}
                      <p className="text-xs text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2">
                        {item.note}
                      </p>

                      {/* Bottom Row: Author/Solver + Actions */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200/80 dark:border-slate-800">
                        <div className="flex flex-wrap items-center gap-2 text-xs min-w-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <UserAvatar
                              src={getUserAvatar(item.authorProfile)}
                              name={authorName}
                              sizeClass="h-5 w-5"
                            />
                            <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                              {authorName}
                            </span>
                          </div>
                          {item.status === "solved" && solverName && (
                            <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                              • Phá giải bởi <strong>{solverName}</strong>
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDeleteChallengeDirect(item)}
                            className="min-h-[32px] inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-slate-700 dark:text-slate-200 transition disabled:opacity-50"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>Xóa</span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDeleteChallengeWithPenalty(item)}
                            className="min-h-[32px] inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-600 hover:text-white px-2.5 py-1 text-[11px] font-bold text-rose-600 dark:text-rose-400 transition disabled:opacity-50"
                          >
                            {isBusy ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <ShieldAlert className="h-3 w-3" />
                            )}
                            <span>Xóa rác &amp; Phạt</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {challengeVisibleCount < filteredChallenges.length && (
                  <div className="pt-2 flex justify-center">
                    <button
                      type="button"
                      onClick={() => setChallengeVisibleCount((prev) => prev + 15)}
                      className="min-h-[38px] px-4 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 transition"
                    >
                      Xem thêm ({filteredChallenges.length - challengeVisibleCount} thử thách còn lại)
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
      <BackToTopButton />
    </div>
  );
}
