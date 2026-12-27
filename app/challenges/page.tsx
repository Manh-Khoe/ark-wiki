"use client";

import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import Link from "next/link";
import {
  supabase,
  isSupabaseConfigured,
  ChallengeRecord,
  ChallengeConfig,
  DEFAULT_CHALLENGE_CONFIG,
  TeamMemberRecord,
  reconstructTeamFromMembers,
  fetchChallengeConfig,
  getVietnamDateString,
  toggleChallengeBoost,
  getPublicDisplayName,
  getUserAvatar,
  matchesVietnameseSearch,
  getTacticalTag,
} from "@/utils/supabase";
import {
  Character,
  EquippedCharacter,
  findCharacterByName,
  SlotCharacter,
} from "@/data/mockCharacters";
import { useLanguage } from "@/contexts/LanguageContext";
import CharacterCard from "@/components/matchup/CharacterCard";
import UserAvatar from "@/components/ui/UserAvatar";
import CustomSelect from "@/components/ui/CustomSelect";
import BackToTopButton from "@/components/ui/BackToTopButton";
import { HuntBeastIcon } from "@/components/icons/GameIcons";
import ScoringRulesModal from "@/components/ui/ScoringRulesModal";
import {
  Flame,
  Info,
  Plus,
  Search,
  ArrowUpDown,
  Zap,
  CheckCircle2,
  XCircle,
  Loader2,
  Clock,
  Lock,
  X,
  ArrowRight,
  ThumbsUp,
  AlertCircle,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  Trophy,
} from "lucide-react";

type StatusFilter = "open" | "solved" | "mine";
type ModeFilter = "all" | "gvg" | "arena";
type SortBy = "newest" | "most_needed" | "highest_reward";

interface InlineCounterItem {
  id: string;
  author_id: string | null;
  note: string;
  tags: string[];
  votes: number;
  created_at?: string;
  author?: {
    id?: string;
    display_name?: string | null;
    ingame_name?: string | null;
    avatar_url?: string | null;
    custom_avatar_url?: string | null;
  } | null;
  offenseTeam: EquippedCharacter[];
}

const CHALLENGES_CACHE_TTL_MS = 60_000;
const challengesModuleCache: {
  challenges: ChallengeRecord[] | null;
  counterCountMap: Record<string, number>;
  config: ChallengeConfig;
  userId: string | null;
  lastFetchedAt: number;
} = {
  challenges: null,
  counterCountMap: {},
  config: DEFAULT_CHALLENGE_CONFIG,
  userId: null,
  lastFetchedAt: 0,
};

let hasChallengesCacheListener = false;
if (typeof window !== "undefined" && !hasChallengesCacheListener) {
  hasChallengesCacheListener = true;
  window.addEventListener("ark-challenges-updated", () => {
    challengesModuleCache.challenges = null;
    challengesModuleCache.lastFetchedAt = 0;
  });
}

export default function ChallengesPage() {
  const { language, user, userRole, t } = useLanguage();
  const isVi = language === "vi";
  const currentUserId = user?.id ?? null;
  const canSolve =
    Boolean(currentUserId) &&
    (userRole === "contributor" || userRole === "admin");

  const hasMatchingCache =
    challengesModuleCache.challenges !== null &&
    challengesModuleCache.userId === currentUserId;

  const [challenges, setChallenges] = useState<ChallengeRecord[]>(() =>
    hasMatchingCache ? challengesModuleCache.challenges! : []
  );
  const [counterCountMap, setCounterCountMap] = useState<Record<string, number>>(() =>
    hasMatchingCache ? challengesModuleCache.counterCountMap : {}
  );
  const [expandedChallengeId, setExpandedChallengeId] = useState<string | null>(null);
  const [countersByMatchup, setCountersByMatchup] = useState<
    Record<string, InlineCounterItem[]>
  >({});
  const [loadingMatchupCounters, setLoadingMatchupCounters] = useState<
    Record<string, boolean>
  >({});
  const [config, setConfig] = useState<ChallengeConfig>(() =>
    hasMatchingCache ? challengesModuleCache.config : DEFAULT_CHALLENGE_CONFIG
  );
  const [isLoading, setIsLoading] = useState<boolean>(() => !hasMatchingCache);
  const hasLoadedRef = useRef<boolean>(hasMatchingCache);

  // Filters & Pagination
  const [statusTab, setStatusTab] = useState<StatusFilter>("open");
  const [modeFilter, setModeFilter] = useState<ModeFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortBy>("newest");
  const [visibleCount, setVisibleCount] = useState<number>(15);

  // Interactions & Modals
  const [scoringModalOpen, setScoringModalOpen] = useState(false);
  const [boostingId, setBoostingId] = useState<string | null>(null);
  const [confirmCloseTarget, setConfirmCloseTarget] =
    useState<ChallengeRecord | null>(null);
  const [isClosing, setIsClosing] = useState(false);
  const [loginPromptOpen, setLoginPromptOpen] = useState(false);
  const [toast, setToast] = useState<{
    text: string;
    type: "success" | "error";
  } | null>(null);

  const showToast = useCallback(
    (text: string, type: "success" | "error" = "success") => {
      setToast({ text, type });
      setTimeout(() => setToast(null), 3500);
    },
    []
  );

  const fetchChallenges = useCallback(
    async (silent = false, force = false) => {
      if (!isSupabaseConfigured) {
        setIsLoading(false);
        return;
      }

      const cacheValidForUser =
        challengesModuleCache.challenges !== null &&
        challengesModuleCache.userId === currentUserId;
      const isFresh =
        cacheValidForUser &&
        Date.now() - challengesModuleCache.lastFetchedAt <= CHALLENGES_CACHE_TTL_MS;

      if (!force && cacheValidForUser) {
        setChallenges(challengesModuleCache.challenges!);
        setCounterCountMap(challengesModuleCache.counterCountMap);
        setConfig(challengesModuleCache.config);
        setIsLoading(false);
        hasLoadedRef.current = true;
        if (isFresh) return;
      } else if (!silent && !hasLoadedRef.current && !cacheValidForUser) {
        setIsLoading(true);
      }

      try {
        const [cfg, chRes] = await Promise.all([
          fetchChallengeConfig(),
          supabase
            .from("challenges")
            .select("*")
            .order("created_at", { ascending: false })
            .limit(300),
        ]);
        setConfig(cfg);

        const rawChallenges = chRes.data || [];
        if (chRes.error || rawChallenges.length === 0) {
          challengesModuleCache.challenges = [];
          challengesModuleCache.counterCountMap = {};
          challengesModuleCache.config = cfg;
          challengesModuleCache.userId = currentUserId;
          challengesModuleCache.lastFetchedAt = Date.now();
          setChallenges([]);
          setCounterCountMap({});
          hasLoadedRef.current = true;
          return;
        }

        const challengeIds = rawChallenges.map((c: any) => c.id);
        const matchupIds = Array.from(
          new Set(rawChallenges.map((c: any) => c.matchup_id).filter(Boolean))
        );
        const authorIds = Array.from(
          new Set(rawChallenges.map((c: any) => c.author_id).filter(Boolean))
        );

        const [matchupsRes, membersRes, boostsRes, profilesRes, countersRes] =
          await Promise.all([
            matchupIds.length > 0
              ? supabase
                  .from("matchups")
                  .select("id, mode, matchup_hash")
                  .in("id", matchupIds)
              : Promise.resolve({ data: [] }),
            matchupIds.length > 0
              ? supabase
                  .from("team_members")
                  .select(
                    "parent_id, team_type, slot_index, character_name, bond_id, gears"
                  )
                  .in("parent_id", matchupIds)
                  .eq("team_type", "defense")
                  .order("slot_index", { ascending: true })
              : Promise.resolve({ data: [] }),
            challengeIds.length > 0
              ? supabase
                  .from("challenge_boosts")
                  .select("challenge_id, user_id")
                  .in("challenge_id", challengeIds)
              : Promise.resolve({ data: [] }),
            authorIds.length > 0
              ? supabase
                  .from("profiles")
                  .select(
                    "id, display_name, ingame_name, avatar_url, custom_avatar_url"
                  )
                  .in("id", authorIds)
              : Promise.resolve({ data: [] }),
            matchupIds.length > 0
              ? supabase
                  .from("counters")
                  .select("id, matchup_id")
                  .in("matchup_id", matchupIds)
              : Promise.resolve({ data: [] }),
          ]);

        const countMap: Record<string, number> = {};
        (countersRes.data || []).forEach((cnt: any) => {
          if (cnt?.matchup_id) {
            countMap[cnt.matchup_id] = (countMap[cnt.matchup_id] || 0) + 1;
          }
        });
        setCounterCountMap(countMap);
        setCountersByMatchup({});

        const matchupMap = new Map<string, any>();
        (matchupsRes.data || []).forEach((m: any) => matchupMap.set(m.id, m));

        const defMembersMap = new Map<string, TeamMemberRecord[]>();
        (membersRes.data || []).forEach((tm: any) => {
          const arr = defMembersMap.get(tm.parent_id) || [];
          arr.push(tm);
          defMembersMap.set(tm.parent_id, arr);
        });

        const boostsMap = new Map<string, string[]>();
        (boostsRes.data || []).forEach((b: any) => {
          const arr = boostsMap.get(b.challenge_id) || [];
          arr.push(b.user_id);
          boostsMap.set(b.challenge_id, arr);
        });

        const profileMap = new Map<string, any>();
        (profilesRes.data || []).forEach((p: any) => profileMap.set(p.id, p));

        const hydrated: ChallengeRecord[] = rawChallenges.map((c: any) => {
          const m = matchupMap.get(c.matchup_id);
          const rawMembers = defMembersMap.get(c.matchup_id) || [];
          let defTeam: (string | SlotCharacter)[] =
            reconstructTeamFromMembers(rawMembers);

          if (defTeam.length === 0 && m?.matchup_hash) {
            defTeam = String(m.matchup_hash)
              .split("-")
              .map((s) => s.trim())
              .filter(Boolean);
          }

          const boostUserIds = boostsMap.get(c.id) || [];
          return {
            ...c,
            mode:
              (m?.mode || "gvg").toLowerCase() === "arena" ? "arena" : "gvg",
            matchup_hash: m?.matchup_hash || "",
            defense_team: defTeam,
            author: profileMap.get(c.author_id) || null,
            boosts_count: boostUserIds.length,
            has_boosted: Boolean(
              currentUserId && boostUserIds.includes(currentUserId)
            ),
          };
        });

        challengesModuleCache.challenges = hydrated;
        challengesModuleCache.counterCountMap = countMap;
        challengesModuleCache.config = cfg;
        challengesModuleCache.userId = currentUserId;
        challengesModuleCache.lastFetchedAt = Date.now();
        setChallenges(hydrated);
        hasLoadedRef.current = true;
      } catch (err) {
        console.error("Lỗi tải danh sách Thử Thách:", err);
      } finally {
        setIsLoading(false);
      }
    },
    [currentUserId]
  );

  useEffect(() => {
    fetchChallenges(hasLoadedRef.current, false);
  }, [fetchChallenges]);

  useEffect(() => {
    const onUpdated = () => {
      challengesModuleCache.challenges = null;
      challengesModuleCache.lastFetchedAt = 0;
      fetchChallenges(true, true);
    };
    window.addEventListener("ark-challenges-updated", onUpdated);
    return () => window.removeEventListener("ark-challenges-updated", onUpdated);
  }, [fetchChallenges]);

  // Khóa cuộn nền khi mở modal xác nhận đóng kèo hoặc mời đăng nhập
  useEffect(() => {
    if (!confirmCloseTarget && !loginPromptOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [confirmCloseTarget, loginPromptOpen]);

  useEffect(() => {
    if (!currentUserId && statusTab === "mine") {
      setStatusTab("open");
    }
  }, [currentUserId, statusTab]);

  useEffect(() => {
    setVisibleCount(15);
  }, [statusTab, modeFilter, searchQuery, sortBy]);

  // Tính hạn mức cá nhân theo dữ liệu đang tải + system_settings
  const userQuota = useMemo(() => {
    if (!currentUserId) return { openCount: 0, dailyCount: 0 };
    const todayVn = getVietnamDateString(new Date());
    let openCount = 0;
    let dailyCount = 0;
    challenges.forEach((c) => {
      if (c.author_id === currentUserId) {
        if (c.status === "open") openCount += 1;
        if (c.created_at && getVietnamDateString(c.created_at) === todayVn) {
          dailyCount += 1;
        }
      }
    });
    return { openCount, dailyCount };
  }, [challenges, currentUserId]);

  const statusCounts = useMemo(() => {
    let open = 0;
    let solved = 0;
    let mine = 0;
    challenges.forEach((c) => {
      if (c.status === "open") open += 1;
      if (c.status === "solved") solved += 1;
      if (currentUserId && c.author_id === currentUserId) mine += 1;
    });
    return { open, solved, mine };
  }, [challenges, currentUserId]);

  const filteredAndSorted = useMemo(() => {
    const filtered = challenges.filter((c) => {
      if (statusTab === "open" && c.status !== "open") return false;
      if (statusTab === "solved" && c.status !== "solved") return false;
      if (statusTab === "mine" && c.author_id !== currentUserId) return false;

      if (modeFilter !== "all" && c.mode !== modeFilter) return false;

      if (searchQuery.trim()) {
        const heroNames = (c.defense_team || [])
          .map((d) => (typeof d === "string" ? d : d?.name || ""))
          .join(" ");
        const authorName = getPublicDisplayName(
          c.author || { id: c.author_id }
        );
        const match =
          matchesVietnameseSearch(heroNames, searchQuery) ||
          matchesVietnameseSearch(c.note, searchQuery) ||
          matchesVietnameseSearch(authorName, searchQuery);
        if (!match) return false;
      }

      return true;
    });

    const getEffectiveMult = (c: ChallengeRecord) => {
      if (c.status === "solved" && c.reward_multiplier) {
        return c.reward_multiplier;
      }
      return 1 + c.boosts_count >= config.x3_boost_threshold ? 3 : 2;
    };

    filtered.sort((a, b) => {
      if (sortBy === "most_needed") {
        const diff = b.boosts_count - a.boosts_count;
        if (diff !== 0) return diff;
      } else if (sortBy === "highest_reward") {
        const multDiff = getEffectiveMult(b) - getEffectiveMult(a);
        if (multDiff !== 0) return multDiff;
        const boostDiff = b.boosts_count - a.boosts_count;
        if (boostDiff !== 0) return boostDiff;
      }
      return (
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    });

    return filtered;
  }, [
    challenges,
    statusTab,
    modeFilter,
    searchQuery,
    sortBy,
    currentUserId,
    config.x3_boost_threshold,
  ]);

  const handleToggleExpandCounters = useCallback(
    async (challenge: ChallengeRecord) => {
      if (expandedChallengeId === challenge.id) {
        setExpandedChallengeId(null);
        return;
      }

      setExpandedChallengeId(challenge.id);
      const matchupId = challenge.matchup_id;
      if (!matchupId || countersByMatchup[matchupId] || !isSupabaseConfigured) {
        return;
      }

      setLoadingMatchupCounters((prev) => ({ ...prev, [matchupId]: true }));
      try {
        const { data: counterRows, error: cntErr } = await supabase
          .from("counters")
          .select(
            "id, author_id, note, tags, votes, created_at, profiles(id, display_name, ingame_name, avatar_url, custom_avatar_url)"
          )
          .eq("matchup_id", matchupId)
          .order("votes", { ascending: false })
          .order("created_at", { ascending: false });

        if (cntErr) throw cntErr;

        const rawCounters = counterRows || [];
        const counterIds = rawCounters.map((c: any) => c.id).filter(Boolean);

        let offRows: TeamMemberRecord[] = [];
        if (counterIds.length > 0) {
          const { data: membersData } = await supabase
            .from("team_members")
            .select("*")
            .in("parent_id", counterIds)
            .eq("team_type", "offense")
            .order("slot_index", { ascending: true });
          offRows = (membersData as TeamMemberRecord[]) || [];
        }

        const missingNames = Array.from(
          new Set(
            offRows
              .map((m) => m.character_name)
              .filter((n) => n && !findCharacterByName(n))
          )
        );
        const dbCharMap = new Map<string, Character>();
        if (missingNames.length > 0) {
          const { data: dbChars } = await supabase
            .from("master_characters")
            .select("*")
            .in("name", missingNames);
          (dbChars || []).forEach((row: any) => {
            if (!row?.name) return;
            dbCharMap.set(row.name.toLowerCase(), {
              id: `db-${row.id}`,
              name: row.name,
              element: row.element || "Flame",
              role: row.role || "Warrior",
              rarity: (Number(row.rarity || 5) as 3 | 4 | 5),
              stars: (Number(row.rarity || 5) as 3 | 4 | 5),
              avatarUrl: row.avatar_url || "",
            });
          });
        }

        const membersByCounter = new Map<string, TeamMemberRecord[]>();
        offRows.forEach((m) => {
          const arr = membersByCounter.get(m.parent_id) || [];
          arr.push(m);
          membersByCounter.set(m.parent_id, arr);
        });

        const hydratedCounters: InlineCounterItem[] = rawCounters.map((cnt: any) => {
          const cntMembers = (membersByCounter.get(cnt.id) || []).sort(
            (a, b) => a.slot_index - b.slot_index
          );
          const offenseTeam: EquippedCharacter[] = cntMembers.map((m) => {
            const base =
              findCharacterByName(m.character_name) ||
              dbCharMap.get(m.character_name.toLowerCase()) || {
                id: `unknown-${m.character_name.toLowerCase().replace(/[^a-z0-9]/g, "")}`,
                name: m.character_name,
                element: "Flame",
                role: "Warrior",
                rarity: 5,
                stars: 5,
                avatarUrl: "",
              };
            return {
              ...base,
              bond: m.bond_id || null,
              gears: m.gears || [],
            };
          });

          const profileObj = Array.isArray(cnt.profiles)
            ? cnt.profiles[0]
            : cnt.profiles;

          return {
            id: cnt.id,
            author_id: cnt.author_id || null,
            note: cnt.note || "",
            tags: Array.isArray(cnt.tags) ? cnt.tags : [],
            votes: Number(cnt.votes || 0),
            created_at: cnt.created_at,
            author: profileObj || null,
            offenseTeam,
          };
        });

        setCountersByMatchup((prev) => ({ ...prev, [matchupId]: hydratedCounters }));
        setCounterCountMap((prev) => ({
          ...prev,
          [matchupId]: hydratedCounters.length,
        }));
      } catch (err) {
        console.error("Lỗi tải danh sách counter cho Thử Thách:", err);
        showToast(
          isVi
            ? "Không thể tải danh sách counter!"
            : "Failed to load counter solutions!",
          "error"
        );
      } finally {
        setLoadingMatchupCounters((prev) => ({ ...prev, [matchupId]: false }));
      }
    },
    [countersByMatchup, expandedChallengeId, isVi, showToast]
  );

  const handleToggleBoost = async (challenge: ChallengeRecord) => {
    if (!currentUserId) {
      setLoginPromptOpen(true);
      return;
    }
    if (challenge.author_id === currentUserId) {
      showToast(
        isVi
          ? "Bạn là người đăng thử thách này nên không thể tự +1!"
          : "You cannot boost your own challenge!",
        "error"
      );
      return;
    }
    if (challenge.status !== "open" || boostingId === challenge.id) return;

    const prevBoosted = challenge.has_boosted;
    const prevCount = challenge.boosts_count;

    // Optimistic UI (đồng bộ luôn vào module cache)
    setBoostingId(challenge.id);
    setChallenges((prev) => {
      const next = prev.map((item) =>
        item.id === challenge.id
          ? {
              ...item,
              has_boosted: !prevBoosted,
              boosts_count: Math.max(0, prevCount + (prevBoosted ? -1 : 1)),
            }
          : item
      );
      if (challengesModuleCache.userId === currentUserId) {
        challengesModuleCache.challenges = next;
      }
      return next;
    });

    const res = await toggleChallengeBoost(
      challenge.id,
      currentUserId,
      prevBoosted
    );

    setBoostingId(null);
    if (!res.success) {
      // Rollback
      setChallenges((prev) => {
        const next = prev.map((item) =>
          item.id === challenge.id
            ? { ...item, has_boosted: prevBoosted, boosts_count: prevCount }
            : item
        );
        if (challengesModuleCache.userId === currentUserId) {
          challengesModuleCache.challenges = next;
        }
        return next;
      });
      showToast(res.error || "Không thể cập nhật +1 Cần giải", "error");
    }
  };

  const handleConfirmCloseChallenge = async () => {
    if (!confirmCloseTarget || isClosing) return;
    setIsClosing(true);
    try {
      const { error } = await supabase.rpc("close_own_challenge", {
        p_challenge_id: confirmCloseTarget.id,
      });
      if (error) throw error;

      setChallenges((prev) => {
        const next = prev.map((item) =>
          item.id === confirmCloseTarget.id
            ? { ...item, status: "closed" as const }
            : item
        );
        if (challengesModuleCache.userId === currentUserId) {
          challengesModuleCache.challenges = next;
        }
        return next;
      });
      setConfirmCloseTarget(null);
      window.dispatchEvent(new CustomEvent("ark-challenges-updated"));
      showToast(
        isVi ? "Đã đóng Thử Thách thành công!" : "Challenge closed successfully!"
      );
    } catch (err: any) {
      showToast(err?.message || "Không thể đóng Thử Thách", "error");
    } finally {
      setIsClosing(false);
    }
  };

  return (
    <main className="flex-1 w-full bg-slate-50 dark:bg-slate-950 transition-colors duration-150">
      <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 pt-3.5 sm:pt-6 pb-10 space-y-3.5 sm:space-y-4">
        {/* Header gọn sạch (không khung bọc icon lửa, nút chính tông Cyan) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center justify-between sm:justify-start gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <HuntBeastIcon className="h-6 w-6 text-amber-500 shrink-0" />
                <h1 className="text-lg sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white uppercase leading-tight">
                  {isVi ? "THỬ THÁCH GIẢI MÃ" : "COUNTER CHALLENGES"}
                </h1>
              </div>

              {/* Mobile quick refresh icon inline with title (balanced like /leaderboard) */}
              <button
                type="button"
                onClick={() => fetchChallenges(true, true)}
                className="sm:hidden min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition active:scale-95 shrink-0"
                title={isVi ? "Làm mới danh sách" : "Refresh list"}
                aria-label={isVi ? "Làm mới danh sách" : "Refresh list"}
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>

            <p className="hidden md:block text-xs text-slate-500 dark:text-slate-400">
              {isVi
                ? "Đăng đội thủ khó nhờ cộng đồng phá giải — thưởng x2–x3 điểm."
                : "Post tough defense teams for community solvers — x2–x3 bonus points."}
            </p>

            {currentUserId && (
              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 sm:justify-start sm:gap-3 pt-0.5">
                <span className="whitespace-nowrap">
                  {isVi ? "Đang mở:" : "Open:"}{" "}
                  <strong className="text-amber-600 dark:text-amber-400 font-bold">
                    {userQuota.openCount}/{config.max_open_per_user}
                  </strong>
                </span>
                <span className="hidden sm:inline text-slate-300 dark:text-slate-700">•</span>
                <span className="whitespace-nowrap">
                  {isVi ? "Lượt hôm nay:" : "Today:"}{" "}
                  <strong className="text-cyan-600 dark:text-cyan-400 font-bold">
                    {userQuota.dailyCount}/{config.max_daily_per_user}
                  </strong>
                </span>
              </div>
            )}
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
              onClick={() => fetchChallenges(true, true)}
              className="hidden sm:inline-flex min-h-[38px] items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-2 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
              title={isVi ? "Làm mới danh sách" : "Refresh list"}
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>

            <Link
              href="/?post_challenge=1"
              className="min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 active:scale-95 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              <span>{isVi ? "Đăng Thử Thách" : "Post Challenge"}</span>
            </Link>
          </div>
        </div>

        {/* Bộ lọc phẳng (bỏ khung lồng khung) */}
        <div className="space-y-2.5">
          {/* Thanh Tab Trạng Thái dạng phẳng có gạch chân Cyan, giãn đều 100% trên Mobile */}
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800">
            <div
              className={`grid ${
                currentUserId ? "grid-cols-3" : "grid-cols-2"
              } w-full sm:w-auto sm:flex sm:items-center sm:gap-5`}
            >
              <button
                type="button"
                onClick={() => setStatusTab("open")}
                className={`pb-2.5 text-xs font-bold whitespace-nowrap border-b-2 text-center justify-center inline-flex items-center transition-colors ${
                  statusTab === "open"
                    ? "border-cyan-500 text-cyan-600 dark:text-cyan-400"
                    : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
              >
                {isVi ? "Đang mở" : "Open"} ({statusCounts.open})
              </button>
              <button
                type="button"
                onClick={() => setStatusTab("solved")}
                className={`pb-2.5 text-xs font-bold whitespace-nowrap border-b-2 text-center justify-center inline-flex items-center transition-colors ${
                  statusTab === "solved"
                    ? "border-cyan-500 text-cyan-600 dark:text-cyan-400"
                    : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
              >
                {isVi ? "Đã phá giải" : "Solved"} ({statusCounts.solved})
              </button>
              {currentUserId && (
                <button
                  type="button"
                  onClick={() => setStatusTab("mine")}
                  className={`pb-2.5 text-xs font-bold whitespace-nowrap border-b-2 text-center justify-center inline-flex items-center transition-colors ${
                    statusTab === "mine"
                      ? "border-cyan-500 text-cyan-600 dark:text-cyan-400"
                      : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                  }`}
                >
                  {isVi ? "Của tôi" : "Mine"} ({statusCounts.mine})
                </button>
              )}
            </div>

            {/* Lọc chế độ gọn trên Desktop cùng hàng */}
            <div className="hidden sm:inline-flex items-center gap-1 pb-2 shrink-0">
              {(["all", "gvg", "arena"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setModeFilter(m)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold whitespace-nowrap transition-colors ${
                    modeFilter === m
                      ? "bg-cyan-500/15 text-cyan-600 dark:text-cyan-400"
                      : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                  }`}
                >
                  {m === "all"
                    ? isVi
                      ? "Tất cả"
                      : "All"
                    : m === "gvg"
                    ? "GVG"
                    : "Arena"}
                </button>
              ))}
            </div>
          </div>

          {/* Mobile Mode Filter + Count trên 1 dòng mảnh */}
          <div className="flex sm:hidden items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1">
              {(["all", "gvg", "arena"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setModeFilter(m)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold whitespace-nowrap transition-colors ${
                    modeFilter === m
                      ? "bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30"
                      : "text-slate-500 dark:text-slate-400 border border-transparent hover:text-slate-800 dark:hover:text-slate-200"
                  }`}
                >
                  {m === "all"
                    ? isVi
                      ? "Tất cả"
                      : "All"
                    : m === "gvg"
                    ? "GVG"
                    : "Arena"}
                </button>
              ))}
            </div>
            <span className="text-[11px] text-slate-400 whitespace-nowrap">
              {isVi
                ? `Hiển thị ${Math.min(visibleCount, filteredAndSorted.length)} / ${filteredAndSorted.length}`
                : `${Math.min(visibleCount, filteredAndSorted.length)} / ${filteredAndSorted.length}`}
            </span>
          </div>

          {/* Ô Tìm Kiếm (flex-1) + Dropdown Sắp Xếp cùng 1 hàng ngang */}
          <div className="flex items-center gap-2 w-full">
            <div className="relative flex-1 min-w-0">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                enterKeyHint="search"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    e.currentTarget.blur();
                  }
                }}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isVi
                    ? "Tìm tướng, ghi chú..."
                    : "Search hero, note..."
                }
                className="w-full h-9 pl-8 pr-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <span className="hidden sm:inline text-[11px] text-slate-400 whitespace-nowrap shrink-0">
              {isVi
                ? `Hiển thị ${Math.min(visibleCount, filteredAndSorted.length)} / ${filteredAndSorted.length}`
                : `${Math.min(visibleCount, filteredAndSorted.length)} / ${filteredAndSorted.length}`}
            </span>

            <CustomSelect
              value={sortBy}
              onChange={(val) => setSortBy(val as SortBy)}
              icon={<ArrowUpDown className="h-3 w-3" />}
              ariaLabel={isVi ? "Sắp xếp thử thách" : "Sort challenges"}
              className="shrink-0"
              buttonClassName="h-9 max-w-[140px] sm:max-w-none"
              size="sm"
              align="right"
              options={[
                { value: "newest", label: isVi ? "Mới nhất" : "Newest" },
                {
                  value: "most_needed",
                  label: isVi ? "Nhiều người cần nhất" : "Most Needed",
                },
                {
                  value: "highest_reward",
                  label: isVi
                    ? "Thưởng cao nhất (x3 → x2)"
                    : "Highest Reward (x3 → x2)",
                },
              ]}
            />
          </div>
        </div>

        {/* Challenge Cards List */}
        {isLoading ? (
          <div className="py-14 flex flex-col items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <Loader2 className="h-6 w-6 animate-spin text-cyan-500 mb-2" />
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isVi
                ? "Đang tải danh sách Thử Thách..."
                : "Loading challenges..."}
            </p>
          </div>
        ) : filteredAndSorted.length === 0 ? (
          <div className="py-10 px-3 sm:py-12 sm:px-4 text-center rounded-none border-0 bg-transparent sm:rounded-xl sm:border sm:border-dashed sm:border-slate-200 dark:sm:border-slate-800 sm:bg-white dark:sm:bg-slate-900 space-y-2">
            <HuntBeastIcon className="h-7 w-7 text-slate-400/70 mx-auto" />
            <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
              {isVi
                ? "Chưa có Thử Thách nào phù hợp với bộ lọc"
                : "No challenges match the current filter"}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              {isVi
                ? "Gặp đội hình phòng thủ hóc búa? Xếp đội thủ trên Bàn Chiến Thuật và đăng Thử Thách để nhờ cộng đồng giải mã."
                : "Stuck against a tough defense? Place the defense on the Tactical Board and post a Challenge."}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredAndSorted.slice(0, visibleCount).map((item) => {
              const x3Threshold = Math.max(
                2,
                Number(config.x3_boost_threshold) ||
                  DEFAULT_CHALLENGE_CONFIG.x3_boost_threshold
              );
              const totalNeeds = 1 + item.boosts_count;
              const activeMultiplier =
                item.status === "solved" && item.reward_multiplier
                  ? item.reward_multiplier
                  : totalNeeds >= x3Threshold
                  ? 3
                  : 2;
              const isX3 = activeMultiplier === 3;
              const neededForX3 = Math.max(0, x3Threshold - totalNeeds);
              const isOwner = Boolean(
                currentUserId && item.author_id === currentUserId
              );
              const authorName = getPublicDisplayName(
                item.author || { id: item.author_id }
              );
              const defNames = (item.defense_team || [])
                .map((d) => (typeof d === "string" ? d : d?.name || ""))
                .filter(Boolean);
              const counterCount = counterCountMap[item.matchup_id] || 0;
              const isExpanded = expandedChallengeId === item.id;
              const isLoadingInlineCounters = Boolean(
                loadingMatchupCounters[item.matchup_id]
              );
              const rawInlineCounters = countersByMatchup[item.matchup_id] || [];
              const orderedInlineCounters =
                item.status === "solved" && item.solved_by_counter_id
                  ? [
                      ...rawInlineCounters.filter(
                        (sol) => sol.id === item.solved_by_counter_id
                      ),
                      ...rawInlineCounters.filter(
                        (sol) => sol.id !== item.solved_by_counter_id
                      ),
                    ]
                  : rawInlineCounters;

              return (
                <div
                  key={item.id}
                  className={`rounded-xl border p-3.5 sm:p-4 bg-white dark:bg-slate-900 space-y-3 transition-colors ${
                    isX3 && item.status === "open"
                      ? "border-amber-500/45 dark:border-amber-500/40"
                      : "border-slate-200 dark:border-slate-800"
                  }`}
                >
                  {/* Top Row: Mode + Multiplier + Status */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase border ${
                          item.mode === "arena"
                            ? "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/25"
                            : "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/25"
                        }`}
                      >
                        {item.mode === "arena" ? "Arena 4v4" : "GVG 3v3"}
                      </span>

                      {item.status !== "closed" && (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-black border ${
                            isX3
                              ? "bg-gradient-to-r from-amber-500 to-rose-500 text-white border-transparent shadow-2xs"
                              : "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30"
                          }`}
                        >
                          <Flame className="h-3 w-3 shrink-0" />
                          <span>{isX3 ? "x3 (+60đ)" : "x2 (+40đ)"}</span>
                        </span>
                      )}

                      {item.status === "open" && totalNeeds < x3Threshold && neededForX3 > 0 && (
                        <span className="text-[10.5px] text-slate-500 dark:text-slate-400">
                          {isVi
                            ? `Cần thêm ${neededForX3} người +1 để lên x3`
                            : `Need ${neededForX3} more +1 for x3`}
                        </span>
                      )}

                      {item.status === "solved" && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 text-[10.5px] font-bold">
                          <CheckCircle2 className="h-3 w-3 shrink-0" />
                          <span>{isVi ? "Đã phá giải" : "Solved"}</span>
                        </span>
                      )}

                      {item.status === "closed" && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-200/80 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-300/60 dark:border-slate-700 text-[10.5px] font-bold">
                          <XCircle className="h-3 w-3 shrink-0" />
                          <span>{isVi ? "Đã đóng" : "Closed"}</span>
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 text-[11px] text-slate-400">
                      <Link
                        href={
                          currentUserId && item.author_id === currentUserId
                            ? "/profile"
                            : `/profile/${item.author_id}`
                        }
                        className="inline-flex items-center gap-1.5 hover:underline text-slate-600 dark:text-slate-300 font-semibold"
                      >
                        <UserAvatar
                          src={getUserAvatar(item.author)}
                          name={authorName}
                          sizeClass="h-4 w-4"
                          textClass="text-[9px]"
                        />
                        <span>{authorName}</span>
                      </Link>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1 whitespace-nowrap">
                        <Clock className="h-3 w-3" />
                        {new Date(item.created_at).toLocaleDateString(
                          isVi ? "vi-VN" : "en-US"
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Body: Defense Team + Note + Actions */}
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
                    <div className="space-y-2.5 flex-1 min-w-0">
                      <div className="flex items-center flex-wrap gap-1.5 sm:gap-2">
                        {(item.defense_team || []).map((entry, idx) => {
                          const name =
                            typeof entry === "string" ? entry : entry?.name;
                          const bond =
                            typeof entry === "object" ? entry?.bond : null;
                          const gears =
                            typeof entry === "object" ? entry?.gears : [];
                          const char = findCharacterByName(name || "");

                          return char ? (
                            <CharacterCard
                              key={`${item.id}-def-${idx}`}
                              character={char}
                              bond={bond}
                              gears={gears}
                              isDraggable={false}
                              size="sm"
                            />
                          ) : (
                            <div
                              key={`${item.id}-def-fb-${idx}`}
                              className="w-14 sm:w-16 p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-center text-[10px] font-bold text-slate-600 dark:text-slate-300 truncate"
                            >
                              {name}
                            </div>
                          );
                        })}
                      </div>

                      <div className="p-2.5 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-rose-500 mr-1.5">
                          {isVi ? "Cầu cứu:" : "Note:"}
                        </span>
                        <span>{item.note}</span>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex flex-wrap items-center lg:flex-col lg:items-end justify-end gap-2 shrink-0">
                      {item.status === "open" && (
                        <>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={isOwner || boostingId === item.id}
                              onClick={() => handleToggleBoost(item)}
                              title={
                                isOwner
                                  ? isVi
                                    ? "Bạn là người đăng thử thách này"
                                    : "You posted this challenge"
                                  : isVi
                                  ? "Bấm +1 nếu bạn cũng đang cần cách đánh đội hình này"
                                  : "Click +1 if you also need a counter for this team"
                              }
                              className={`min-h-[36px] inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold border transition whitespace-nowrap disabled:opacity-55 disabled:cursor-not-allowed ${
                                item.has_boosted
                                  ? "bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/40"
                                  : "bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-amber-500 hover:text-amber-600 dark:hover:text-amber-400"
                              }`}
                            >
                              {boostingId === item.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <ThumbsUp
                                  className={`h-3.5 w-3.5 ${
                                    item.has_boosted ? "fill-amber-500" : ""
                                  }`}
                                />
                              )}
                              <span>
                                +1 {isVi ? "Cần giải" : "Need"} ({totalNeeds})
                              </span>
                            </button>

                            {isOwner && (
                              <button
                                type="button"
                                onClick={() => setConfirmCloseTarget(item)}
                                className="min-h-[36px] inline-flex items-center justify-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 transition whitespace-nowrap"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                <span>{isVi ? "Đóng" : "Close"}</span>
                              </button>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {canSolve && (
                              <Link
                                href={`/?challenge=${encodeURIComponent(item.id)}`}
                                className="min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-bold bg-cyan-600 hover:bg-cyan-500 text-white shadow-xs transition whitespace-nowrap"
                              >
                                <Zap className="h-3.5 w-3.5 fill-current shrink-0" />
                                <span>
                                  {isVi ? "Phá Giải Ngay" : "Solve Now"}
                                </span>
                              </Link>
                            )}

                            {counterCount > 0 && (
                              <button
                                type="button"
                                onClick={() => handleToggleExpandCounters(item)}
                                className="min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 transition whitespace-nowrap"
                              >
                                <span>
                                  {isExpanded
                                    ? t("common_close", "Đóng")
                                    : isVi
                                    ? `Xem counter (${counterCount})`
                                    : `Counters (${counterCount})`}
                                </span>
                                {isExpanded ? (
                                  <ChevronUp className="h-3.5 w-3.5 shrink-0" />
                                ) : (
                                  <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                                )}
                              </button>
                            )}
                          </div>
                        </>
                      )}

                      {item.status !== "open" && (
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <Link
                            href={`/?def=${encodeURIComponent(
                              defNames.join(",")
                            )}&mode=${item.mode}`}
                            className="min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-600 active:scale-[0.99] px-3.5 py-2 text-xs font-bold text-white transition whitespace-nowrap"
                            title={
                              isVi
                                ? "Nạp đội hình này vào Bàn Chiến Thuật"
                                : "Load this defense onto the Tactical Board"
                            }
                          >
                            <span>
                              {isVi
                                ? "Nạp vào Bàn Chiến Thuật"
                                : "Load to Board"}
                            </span>
                            <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                          </Link>

                          {counterCount > 0 && (
                            <button
                              type="button"
                              onClick={() => handleToggleExpandCounters(item)}
                              className="min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 transition whitespace-nowrap"
                            >
                              <span>
                                {isExpanded
                                  ? t("common_close", "Đóng")
                                  : isVi
                                  ? `Xem counter (${counterCount})`
                                  : `Counters (${counterCount})`}
                              </span>
                              {isExpanded ? (
                                <ChevronUp className="h-3.5 w-3.5 shrink-0" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                              )}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Expandable Inline Counters Accordion (chuẩn Meta Tier List) */}
                  {isExpanded && (
                    <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-3 animate-in fade-in slide-in-from-top-1 duration-150">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <ShieldCheck className="h-4 w-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
                          <h6 className="text-xs font-bold uppercase tracking-wider text-cyan-900 dark:text-cyan-300">
                            {isVi
                              ? `Đội Hình Giải Mã Từ Cộng Đồng (${orderedInlineCounters.length || counterCount})`
                              : `Community Counter Solutions (${orderedInlineCounters.length || counterCount})`}
                          </h6>
                        </div>
                      </div>

                      {isLoadingInlineCounters ? (
                        <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <Loader2 className="h-4 w-4 animate-spin text-cyan-500" />
                          <span>
                            {isVi
                              ? "Đang tải danh sách counter..."
                              : "Loading counter solutions..."}
                          </span>
                        </div>
                      ) : orderedInlineCounters.length === 0 ? (
                        <div className="py-4 text-center text-xs text-slate-400">
                          {isVi
                            ? "Chưa có bài giải mã nào cho đội hình này."
                            : "No counter solutions found for this formation."}
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {orderedInlineCounters.map((sol, solIdx) => {
                            const isWinningSolution = Boolean(
                              item.status === "solved" &&
                                item.solved_by_counter_id &&
                                sol.id === item.solved_by_counter_id
                            );
                            const offNames = sol.offenseTeam
                              .map((c) => c.name)
                              .filter(Boolean);
                            const solAuthorId = sol.author_id || sol.author?.id;
                            const solAuthorName = sol.author
                              ? getPublicDisplayName({
                                  id: solAuthorId || undefined,
                                  ingame_name: sol.author.ingame_name,
                                })
                              : isVi
                              ? "Thành viên cộng đồng"
                              : "Community Tactician";

                            return (
                              <div
                                key={sol.id}
                                className={`rounded-xl border p-3 sm:p-3.5 transition-all ${
                                  isWinningSolution
                                    ? "border-emerald-500/45 bg-emerald-50/40 dark:bg-emerald-950/20"
                                    : "border-slate-200/90 dark:border-slate-800/90 bg-slate-50/70 dark:bg-slate-950/50"
                                }`}
                              >
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                  {/* Left: Rank + Winning Badge + Offense Team + Tags */}
                                  <div className="flex items-center gap-2 sm:gap-3 flex-wrap min-w-0">
                                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 text-[10px] font-black shrink-0">
                                      #{solIdx + 1}
                                    </span>

                                    {isWinningSolution && (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35 text-[10.5px] font-black shrink-0">
                                        <Trophy className="h-3 w-3 shrink-0" />
                                        <span>
                                          {isVi
                                            ? "Lời giải phá giải"
                                            : "Winning Solution"}
                                        </span>
                                      </span>
                                    )}

                                    <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                                      {sol.offenseTeam.map((c, cIdx) => (
                                        <CharacterCard
                                          key={`${sol.id}-off-${c.id}-${cIdx}`}
                                          character={c}
                                          bond={c.bond}
                                          gears={c.gears}
                                          isDraggable={false}
                                          size="sm"
                                        />
                                      ))}
                                    </div>

                                    {sol.tags.length > 0 && (
                                      <div className="flex flex-wrap items-center gap-1">
                                        {sol.tags.map((tagLabel) => {
                                          const tagConfig = getTacticalTag(tagLabel);
                                          return (
                                            <span
                                              key={tagLabel}
                                              style={tagConfig?.customStyle}
                                              className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold border shrink-0 ${
                                                tagConfig
                                                  ? `${tagConfig.bgClass} ${tagConfig.textClass} ${tagConfig.borderClass}`
                                                  : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                                              }`}
                                            >
                                              {tagLabel}
                                            </span>
                                          );
                                        })}
                                      </div>
                                    )}
                                  </div>

                                  {/* Right: Quick actions [Tính tốc GVG] + [Nạp vào Bàn Chiến Thuật →] */}
                                  <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-center">
                                    <Link
                                      href={`/gvg?def=${encodeURIComponent(
                                        defNames.slice(0, 3).join(",")
                                      )}&off=${encodeURIComponent(
                                        offNames.slice(0, 3).join(",")
                                      )}`}
                                      className="min-h-[34px] inline-flex items-center gap-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500 text-amber-600 hover:text-white dark:text-amber-400 dark:hover:text-white border border-amber-500/30 px-2.5 py-1 text-xs font-bold transition whitespace-nowrap"
                                    >
                                      <Zap className="h-3.5 w-3.5 fill-current shrink-0" />
                                      <span>{isVi ? "Tính tốc GVG" : "GVG Speed"}</span>
                                    </Link>

                                    <Link
                                      href={`/?def=${encodeURIComponent(
                                        defNames.join(",")
                                      )}&off=${encodeURIComponent(
                                        offNames.join(",")
                                      )}&mode=${item.mode}`}
                                      className="min-h-[34px] inline-flex items-center gap-1.5 rounded-lg bg-cyan-500/10 hover:bg-cyan-500 text-cyan-700 hover:text-white dark:text-cyan-300 dark:hover:text-white border border-cyan-500/30 px-3 py-1 text-xs font-bold transition whitespace-nowrap"
                                    >
                                      <span>
                                        {isVi
                                          ? "Nạp vào Bàn Chiến Thuật"
                                          : "Load to Board"}
                                      </span>
                                      <ArrowRight className="h-3 w-3 shrink-0" />
                                    </Link>
                                  </div>
                                </div>

                                {sol.note && sol.note.trim() !== "" && (
                                  <div className="mt-2.5 pt-2 border-t border-slate-200/60 dark:border-slate-800/60 text-xs text-slate-700 dark:text-slate-300 italic">
                                    &ldquo;{sol.note}&rdquo;
                                  </div>
                                )}

                                <div className="mt-2.5 pt-2 border-t border-slate-200/60 dark:border-slate-800/60 flex flex-wrap items-center justify-between gap-2 text-xs">
                                  <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                      {isVi ? "Đóng góp bởi:" : "Submitted by:"}
                                    </span>
                                    {solAuthorId ? (
                                      <Link
                                        href={
                                          currentUserId && solAuthorId === currentUserId
                                            ? "/profile"
                                            : `/profile/${solAuthorId}`
                                        }
                                        className="flex items-center gap-1.5 group hover:underline"
                                      >
                                        <UserAvatar
                                          src={getUserAvatar(sol.author)}
                                          name={solAuthorName}
                                          sizeClass="w-4 h-4"
                                          textClass="text-[9px]"
                                          className="ring-1 ring-cyan-500/30"
                                        />
                                        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 group-hover:text-cyan-500 transition-colors">
                                          {solAuthorName}
                                        </span>
                                      </Link>
                                    ) : (
                                      <div className="flex items-center gap-1.5">
                                        <UserAvatar
                                          src={getUserAvatar(sol.author)}
                                          name={solAuthorName}
                                          sizeClass="w-4 h-4"
                                          textClass="text-[9px]"
                                          className="ring-1 ring-cyan-500/30"
                                        />
                                        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                                          {solAuthorName}
                                        </span>
                                      </div>
                                    )}
                                  </div>

                                  <div className="flex items-center gap-2">
                                    {sol.created_at && (
                                      <span className="text-[11px] text-slate-400 whitespace-nowrap">
                                        {new Date(sol.created_at).toLocaleDateString(
                                          isVi ? "vi-VN" : "en-US"
                                        )}
                                      </span>
                                    )}
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200">
                                      <ThumbsUp className="h-3 w-3 text-cyan-500" />
                                      <span>{sol.votes}</span>
                                    </span>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {visibleCount < filteredAndSorted.length && (
              <div className="pt-2 flex justify-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + 15)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors"
                >
                  {isVi
                    ? `Xem thêm (${
                        filteredAndSorted.length - visibleCount
                      } thử thách còn lại)`
                    : `Load more (${
                        filteredAndSorted.length - visibleCount
                      } remaining)`}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Confirm Close Challenge Modal */}
      {confirmCloseTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => !isClosing && setConfirmCloseTarget(null)}
        >
          <div
            className="w-full max-w-sm max-h-[90vh] overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <XCircle className="h-4 w-4 text-rose-500" />
                <span>
                  {isVi ? "Xác nhận đóng Thử Thách" : "Close Challenge"}
                </span>
              </h3>
              <button
                type="button"
                disabled={isClosing}
                onClick={() => setConfirmCloseTarget(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {isVi
                ? "Bạn có chắc muốn đóng thử thách này không? Sau khi đóng, kèo sẽ chuyển khỏi danh sách Đang mở và giải phóng 1 suất đăng thử thách của bạn."
                : "Are you sure you want to close this challenge? It will leave the Open list and free up an open slot for you."}
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isClosing}
                onClick={() => setConfirmCloseTarget(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300"
              >
                {t("common_cancel", "Hủy")}
              </button>
              <button
                type="button"
                disabled={isClosing}
                onClick={handleConfirmCloseChallenge}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
              >
                {isClosing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{isVi ? "Đóng Thử Thách" : "Close Challenge"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Guest Login Prompt */}
      {loginPromptOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => setLoginPromptOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-amber-500 font-bold text-sm">
                <Lock className="h-4 w-4" />
                <span>{t("vote_login_title", "Yêu Cầu Đăng Nhập")}</span>
              </div>
              <button
                type="button"
                onClick={() => setLoginPromptOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {isVi
                ? "Đăng nhập tài khoản Google để bấm +1 Cần giải hoặc đăng Thử Thách mới."
                : "Sign in with Google to boost (+1 Need) or post new Challenges."}
            </p>
            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              {isSupabaseConfigured && (
                <button
                  type="button"
                  onClick={() => {
                    setLoginPromptOpen(false);
                    supabase.auth.signInWithOAuth({
                      provider: "google",
                      options: {
                        redirectTo:
                          typeof window !== "undefined"
                            ? window.location.href
                            : undefined,
                      },
                    });
                  }}
                  className="min-h-[40px] flex-1 rounded-xl bg-cyan-600 hover:bg-cyan-500 px-4 py-2 text-xs font-bold text-white shadow-sm transition"
                >
                  {t("common_login_google", "Đăng nhập Google")}
                </button>
              )}
              <button
                type="button"
                onClick={() => setLoginPromptOpen(false)}
                className="min-h-[40px] flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 transition"
              >
                {t("common_close", "Đóng")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold shadow-2xl border animate-in fade-in slide-in-from-bottom-2 duration-200 ${
            toast.type === "error"
              ? "bg-rose-600 text-white border-rose-500"
              : "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 border-slate-700 dark:border-slate-300"
          }`}
        >
          <AlertCircle className="h-4 w-4 text-amber-400 shrink-0" />
          <span>{toast.text}</span>
        </div>
      )}

      <ScoringRulesModal
        isOpen={scoringModalOpen}
        onClose={() => setScoringModalOpen(false)}
      />
      <BackToTopButton />
    </main>
  );
}
