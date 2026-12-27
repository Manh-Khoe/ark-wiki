"use client";

import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { User } from "@supabase/supabase-js";
import {
  Character,
  EquippedCharacter,
  findCharacterByName,
} from "@/data/mockCharacters";
import CharacterCard from "./CharacterCard";
import UserAvatar from "@/components/ui/UserAvatar";
import CustomSelect from "@/components/ui/CustomSelect";
import BackToTopButton from "@/components/ui/BackToTopButton";
import {
  supabase,
  isSupabaseConfigured,
  TeamMemberRecord,
  toggleCounterVote,
  fetchUserVotedCounterIds,
  TACTICAL_TAGS,
  getTacticalTag,
  getPublicDisplayName,
  getUserAvatar,
  fetchMasterTags,
  TacticalTag,
  matchesVietnameseSearch,
} from "@/utils/supabase";
import {
  Trophy,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  Search,
  Loader2,
  Users,
  Swords,
  ThumbsUp,
  AlertCircle,
  Tag,
  Lock,
  X,
  Zap,
  ArrowUpDown,
  Edit3,
} from "lucide-react";
import {
  GuildCrestIcon,
  ArenaColosseumIcon,
  SpeedChevronIcon,
} from "@/components/icons/GameIcons";
import { useLanguage } from "@/contexts/LanguageContext";

export interface MetaCounterSolution {
  id: string;
  author_id?: string | null;
  counterTeam: EquippedCharacter[];
  note: string;
  votes: number;
  tags?: string[];
  wins?: number;
  losses?: number;
  author?: {
    id?: string;
    display_name: string;
    avatar_url?: string;
    custom_avatar_url?: string | null;
    ingame_name?: string | null;
  } | null;
  created_at?: string;
}

interface MetaTeamItem {
  id: string;
  name: string;
  winrate: string;
  popularity: string;
  defenseTeam: EquippedCharacter[];
  counterTeam: EquippedCharacter[];
  counters: MetaCounterSolution[];
  strategyGuide: string;
  mode: "gvg" | "arena";
  tags?: string[];
  hasSafeFarm?: boolean;
  def_win_rate?: number | null;
  sample_matches?: number | null;
  counterCount: number;
  totalVotes: number;
  updatedAt: number;
  isDynamic?: boolean;
}

interface MetaTierListTabProps {
  onLoadToMatchup: (
    defenseTeam: (EquippedCharacter | Character)[],
    counterTeam?: (EquippedCharacter | Character)[],
    mode?: "gvg" | "arena"
  ) => void;
  isActive?: boolean;
}

const META_CACHE_TTL_MS = 120_000;

const metaModuleCache: {
  gvg: MetaTeamItem[] | null;
  arena: MetaTeamItem[] | null;
  gvgTotalCount: number | null;
  arenaTotalCount: number | null;
  tacticalTags: TacticalTag[] | null;
  lastFetchedAt: { gvg: number; arena: number };
  lastSelectedMode: "gvg" | "arena";
} = {
  gvg: null,
  arena: null,
  gvgTotalCount: null,
  arenaTotalCount: null,
  tacticalTags: null,
  lastFetchedAt: { gvg: 0, arena: 0 },
  lastSelectedMode: "gvg",
};

function clearMetaModuleCache() {
  metaModuleCache.gvg = null;
  metaModuleCache.arena = null;
  metaModuleCache.gvgTotalCount = null;
  metaModuleCache.arenaTotalCount = null;
  metaModuleCache.lastFetchedAt = { gvg: 0, arena: 0 };
}

function updateCachedCounterVotes(
  mode: "gvg" | "arena",
  counterId: string,
  updater: (votes: number) => number
) {
  const list = metaModuleCache[mode];
  if (!list) return;
  metaModuleCache[mode] = list.map((team) => ({
    ...team,
    counters: team.counters.map((cnt) =>
      cnt.id === counterId ? { ...cnt, votes: updater(cnt.votes || 0) } : cnt
    ),
  }));
}

let hasRegisteredModuleMetaListener = false;
if (typeof window !== "undefined" && !hasRegisteredModuleMetaListener) {
  hasRegisteredModuleMetaListener = true;
  window.addEventListener("ark-meta-updated", () => {
    clearMetaModuleCache();
  });
}

export default function MetaTierListTab({
  onLoadToMatchup,
  isActive = true,
}: MetaTierListTabProps) {
  const router = useRouter();
  const { language, t, user } = useLanguage();
  const isVi = language === "vi";
  const [selectedModeTab, setSelectedModeTab] = useState<"gvg" | "arena">(
    () => metaModuleCache.lastSelectedMode
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTagFilter, setSelectedTagFilter] = useState<string>("all");
  const [metaSortBy, setMetaSortBy] = useState<
    "popular" | "most_votes" | "recent" | "least_solutions"
  >("popular");
  const INITIAL_VISIBLE_META = 15;
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_META);
  const [expandedTeamId, setExpandedTeamId] = useState<string | null>(null);
  const [dynamicTeams, setDynamicTeams] = useState<MetaTeamItem[]>(
    () => metaModuleCache[metaModuleCache.lastSelectedMode] ?? []
  );
  const [gvgTotalCount, setGvgTotalCount] = useState<number | null>(
    () => metaModuleCache.gvgTotalCount
  );
  const [arenaTotalCount, setArenaTotalCount] = useState<number | null>(
    () => metaModuleCache.arenaTotalCount
  );
  const [metaRefreshTick, setMetaRefreshTick] = useState(0);
  const [isLoading, setIsLoading] = useState<boolean>(
    () => metaModuleCache[metaModuleCache.lastSelectedMode] === null
  );
  const [votedIds, setVotedIds] = useState<Set<string>>(new Set());
  const [tacticalTags, setTacticalTags] = useState<TacticalTag[]>(
    () => metaModuleCache.tacticalTags ?? []
  );
  const [votingId, setVotingId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [loginPromptOpen, setLoginPromptOpen] = useState(false);
  const [loginPromptReason, setLoginPromptReason] = useState<"vote" | "gvg">("vote");
  const [pendingGvgPath, setPendingGvgPath] = useState<string | null>(null);

  useEffect(() => {
    metaModuleCache.lastSelectedMode = selectedModeTab;
  }, [selectedModeTab]);

  const fetchModeCounts = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    try {
      const [gvgRes, arenaRes] = await Promise.all([
        supabase
          .from("matchups")
          .select("id", { count: "exact", head: true })
          .eq("mode", "gvg"),
        supabase
          .from("matchups")
          .select("id", { count: "exact", head: true })
          .eq("mode", "arena"),
      ]);
      if (typeof gvgRes.count === "number") {
        metaModuleCache.gvgTotalCount = gvgRes.count;
        setGvgTotalCount(gvgRes.count);
      }
      if (typeof arenaRes.count === "number") {
        metaModuleCache.arenaTotalCount = arenaRes.count;
        setArenaTotalCount(arenaRes.count);
      }
    } catch {}
  }, []);

  // Tải danh sách Tag động từ master_tags & số lượng đội hình GVG/Arena độc lập (dùng cache module)
  useEffect(() => {
    if (metaModuleCache.tacticalTags && metaModuleCache.tacticalTags.length > 0) {
      setTacticalTags(metaModuleCache.tacticalTags);
    } else {
      fetchMasterTags().then((tags) => {
        metaModuleCache.tacticalTags = tags;
        setTacticalTags(tags);
      });
    }
    if (
      metaModuleCache.gvgTotalCount === null ||
      metaModuleCache.arenaTotalCount === null
    ) {
      fetchModeCounts();
    }
  }, [fetchModeCounts]);

  // Lắng nghe sự kiện lưu/sửa/xóa counter để xóa cache module và làm mới dữ liệu Meta
  useEffect(() => {
    const handleMetaUpdated = () => {
      clearMetaModuleCache();
      fetchModeCounts();
      setMetaRefreshTick((prev) => prev + 1);
    };
    window.addEventListener("ark-meta-updated", handleMetaUpdated);
    return () => {
      window.removeEventListener("ark-meta-updated", handleMetaUpdated);
    };
  }, [fetchModeCounts]);

  // Đồng bộ danh sách counter user đã vote
  const userId = user?.id ?? null;
  useEffect(() => {
    if (!isSupabaseConfigured || !userId) {
      setVotedIds(new Set());
      return;
    }
    fetchUserVotedCounterIds(userId).then((ids) => setVotedIds(new Set(ids)));
  }, [userId]);

  // Xử lý Toggle Upvote cho counter trong Meta Tier List
  const handleToggleVote = async (
    counterId: string,
    currentVotes: number,
    authorId?: string | null
  ) => {
    if (!user) {
      setLoginPromptReason("vote");
      setPendingGvgPath(null);
      setLoginPromptOpen(true);
      setToastMessage(
        t("vote_login_desc", "Vui lòng đăng nhập Google để bình chọn giải pháp.")
      );
      setTimeout(() => setToastMessage(null), 3000);
      return;
    }

    if (authorId && authorId === user.id) {
      setToastMessage(
        t("vote_self_error", "Bạn không thể tự bình chọn cho chiến thuật của chính mình!")
      );
      setTimeout(() => setToastMessage(null), 3000);
      return;
    }

    if (votingId === counterId) return;

    const isCurrentlyVoted = votedIds.has(counterId);
    const delta = isCurrentlyVoted ? -1 : 1;

    // Optimistic Update ngay lập tức
    setVotingId(counterId);
    setVotedIds((prev) => {
      const next = new Set(prev);
      if (isCurrentlyVoted) next.delete(counterId);
      else next.add(counterId);
      return next;
    });

    setDynamicTeams((prevTeams) =>
      prevTeams.map((team) => ({
        ...team,
        counters: team.counters.map((cnt) =>
          cnt.id === counterId
            ? { ...cnt, votes: Math.max(0, (cnt.votes || 0) + delta) }
            : cnt
        ),
      }))
    );
    updateCachedCounterVotes(selectedModeTab, counterId, (v) =>
      Math.max(0, v + delta)
    );

    try {
      const res = await toggleCounterVote(counterId, currentVotes, authorId);

      if (!res.success) {
        // Rollback nếu có lỗi
        setVotedIds((prev) => {
          const next = new Set(prev);
          if (isCurrentlyVoted) next.add(counterId);
          else next.delete(counterId);
          return next;
        });

        setDynamicTeams((prevTeams) =>
          prevTeams.map((team) => ({
            ...team,
            counters: team.counters.map((cnt) =>
              cnt.id === counterId ? { ...cnt, votes: currentVotes } : cnt
            ),
          }))
        );
        updateCachedCounterVotes(selectedModeTab, counterId, () => currentVotes);

        if (res.error === "AUTH_REQUIRED") {
          setLoginPromptOpen(true);
        }
        setToastMessage(
          res.error === "AUTH_REQUIRED"
            ? t("vote_login_desc", "Vui lòng đăng nhập Google để bình chọn giải pháp.")
            : res.error === "SELF_VOTE_BLOCKED"
            ? t("vote_self_error", "Bạn không thể tự bình chọn cho chiến thuật của chính mình!")
            : res.error || (isVi ? "Không thể thực hiện bình chọn!" : "Could not submit vote!")
        );
        setTimeout(() => setToastMessage(null), 3000);
      } else if (typeof res.newVotes === "number") {
        // Đồng bộ số vote thực tế từ máy chủ
        setDynamicTeams((prevTeams) =>
          prevTeams.map((team) => ({
            ...team,
            counters: team.counters.map((cnt) =>
              cnt.id === counterId ? { ...cnt, votes: res.newVotes! } : cnt
            ),
          }))
        );
        updateCachedCounterVotes(selectedModeTab, counterId, () => res.newVotes!);
      }
    } catch {
      // Rollback
      setVotedIds((prev) => {
        const next = new Set(prev);
        if (isCurrentlyVoted) next.add(counterId);
        else next.delete(counterId);
        return next;
      });
      setDynamicTeams((prevTeams) =>
        prevTeams.map((team) => ({
          ...team,
          counters: team.counters.map((cnt) =>
            cnt.id === counterId ? { ...cnt, votes: currentVotes } : cnt
          ),
        }))
      );
      updateCachedCounterVotes(selectedModeTab, counterId, () => currentVotes);
      setToastMessage(
        isVi
          ? "Đã có lỗi xảy ra khi xử lý bình chọn!"
          : "An error occurred while processing your vote!"
      );
      setTimeout(() => setToastMessage(null), 3000);
    } finally {
      setVotingId(null);
    }
  };

  // Fetch dữ liệu thực tế từ Supabase dựa trên mode đang chọn (cache cấp module -> quay lại tức thì 0ms)
  useEffect(() => {
    let cancelled = false;
    const cached = metaModuleCache[selectedModeTab];
    const isFresh =
      cached !== null &&
      Date.now() - metaModuleCache.lastFetchedAt[selectedModeTab] <= META_CACHE_TTL_MS;

    if (cached !== null) {
      setDynamicTeams(cached);
      setIsLoading(false);
      if (isFresh) return;
    }

    async function fetchRealMeta() {
      if (!isSupabaseConfigured) {
        setDynamicTeams([]);
        setIsLoading(false);
        return;
      }

      const modeToFetch = selectedModeTab;
      if (cached === null) {
        setIsLoading(true);
      }
      try {
        // 1. Lấy danh sách từ bảng matchups theo mode đang chọn (kèm profiles của counter)
        let data: any[] | null = null;
        const { data: dataWithProfiles, error: errWithProfiles } = await supabase
          .from("matchups")
          .select(`
            id,
            matchup_hash,
            mode,
            season_id,
            tags,
            def_win_rate,
            sample_matches,
            created_at,
            counters (
              id,
              note,
              votes,
              wins,
              losses,
              tags,
              created_at,
              author_id,
              profiles (
                id,
                display_name,
                avatar_url,
                custom_avatar_url,
                ingame_name
              )
            )
          `)
          .eq("mode", modeToFetch)
          .order("created_at", { ascending: false })
          .limit(100);

        if (!errWithProfiles && dataWithProfiles) {
          data = dataWithProfiles;
        } else {
          // Fallback nếu custom_avatar_url hoặc relation chưa tồn tại
          const { data: fallbackData, error: fallbackErr } = await supabase
            .from("matchups")
            .select(`
              id,
              matchup_hash,
              mode,
              season_id,
              tags,
              def_win_rate,
              sample_matches,
              created_at,
              counters (
                id,
                note,
                votes,
                wins,
                losses,
                tags,
                created_at,
                author_id,
                profiles (
                  id,
                  display_name,
                  avatar_url,
                  ingame_name
                )
              )
            `)
            .eq("mode", modeToFetch)
            .order("created_at", { ascending: false })
            .limit(100);

          if (!fallbackErr && fallbackData) {
            data = fallbackData;
          } else {
            const { data: plainData, error: plainErr } = await supabase
              .from("matchups")
              .select(`
                id,
                matchup_hash,
                mode,
                season_id,
                tags,
                def_win_rate,
                sample_matches,
                created_at,
                counters (
                  id,
                  note,
                  votes,
                  wins,
                  losses,
                  tags,
                  created_at,
                  author_id
                )
              `)
              .eq("mode", modeToFetch)
              .order("created_at", { ascending: false })
              .limit(100);

            if (plainErr) throw plainErr;
            data = plainData;
          }
        }

        if (data && data.length > 0) {
          // 2. Query song song bảng team_members để cấu trúc lại danh sách tướng
          const matchupIds = data.map((m: any) => m.id);
          const counterIds = data.flatMap((m: any) =>
            (m.counters || []).map((c: any) => c.id)
          );
          const allParentIds = [...matchupIds, ...counterIds];

          const { data: membersData } = await supabase
            .from("team_members")
            .select("*")
            .in("parent_id", allParentIds)
            .order("slot_index", { ascending: true });

          const membersByParent = new Map<string, TeamMemberRecord[]>();
          (membersData || []).forEach((m: TeamMemberRecord) => {
            const list = membersByParent.get(m.parent_id) || [];
            list.push(m);
            membersByParent.set(m.parent_id, list);
          });

          // 3. Cấu trúc lại danh sách tướng thủ (defense) và tướng công (counter) thành mảng Object { name, bond, gears }
          const mapped: MetaTeamItem[] = data.map((item: any, idx: number) => {
            const defMembers = membersByParent.get(item.id) || [];
            const defenseTeam: EquippedCharacter[] = defMembers
              .sort((a, b) => a.slot_index - b.slot_index)
              .map((m) => {
                const base = findCharacterByName(m.character_name);
                if (!base) return null;
                return {
                  ...base,
                  bond: m.bond_id || null,
                  gears: m.gears || [],
                };
              })
              .filter(Boolean) as EquippedCharacter[];

            const counterList: any[] = Array.isArray(item.counters)
              ? item.counters
              : [];

            // Sắp xếp counters theo số vote cao nhất
            const sortedCounters = [...counterList].sort(
              (a, b) => (b.votes || 0) - (a.votes || 0)
            );

            // Xây dựng danh sách đa giải pháp counter
            const solutions: MetaCounterSolution[] = sortedCounters.map((cnt: any) => {
              const cntMembers = membersByParent.get(cnt.id) || [];
              const team: EquippedCharacter[] = cntMembers
                .sort((a, b) => a.slot_index - b.slot_index)
                .map((m) => {
                  const base = findCharacterByName(m.character_name);
                  if (!base) return null;
                  return {
                    ...base,
                    bond: m.bond_id || null,
                    gears: m.gears || [],
                  };
                })
                .filter(Boolean) as EquippedCharacter[];

              const profileObj = Array.isArray(cnt.profiles) ? cnt.profiles[0] : cnt.profiles;
              const author = profileObj
                ? {
                    id: profileObj.id || cnt.author_id,
                    display_name: profileObj.display_name || "Thành viên cộng đồng",
                    avatar_url: profileObj.avatar_url || "",
                    custom_avatar_url: profileObj.custom_avatar_url || null,
                    ingame_name: profileObj.ingame_name || null,
                  }
                : null;

              return {
                id: cnt.id,
                author_id: cnt.author_id,
                counterTeam: team,
                note: cnt.note || "",
                votes: cnt.votes || 0,
                tags: cnt.tags || [],
                wins: cnt.wins,
                losses: cnt.losses,
                author,
                created_at: cnt.created_at,
              };
            });

            const bestSolution = solutions[0];
            const counterTeam = bestSolution?.counterTeam || [];
            // Lấy danh sách tags của giải pháp công Top #1 (có nhiều vote nhất)
            const top1Tags = bestSolution?.tags || [];
            // Kiểm tra xem có ít nhất 1 giải pháp công (ở bất kỳ thứ hạng nào) mang tag "Farm vé vàng an toàn"
            const hasSafeFarm = solutions.some(
              (sol) => sol.tags && sol.tags.includes("Farm vé vàng an toàn")
            );

            // 4. Tính tỷ lệ giữ tháp = wins / (wins + losses)
            const totalWins = counterList.reduce((sum, c) => sum + (c.wins || 0), 0);
            const totalLosses = counterList.reduce((sum, c) => sum + (c.losses || 0), 0);
            const totalBattles = totalWins + totalLosses;
            const winrate =
              totalBattles > 0
                ? `${Math.round((totalWins / totalBattles) * 100)}%`
                : "0%";

            const totalVotes = counterList.reduce(
              (sum, c) => sum + (c.votes || 0),
              0
            );

            // Đặt tên meta gợi mở dựa trên các tướng chính
            const mainNames = defenseTeam
              .slice(0, 2)
              .map((c) => c.name)
              .join(" & ");
            const metaName = mainNames
              ? `Tháp Thủ Meta: ${mainNames}`
              : `Đội Hình Thủ #${idx + 1}`;

            return {
              id: item.id,
              name: metaName,
              winrate,
              popularity: `${counterList.length} giải pháp • ${totalVotes} vote`,
              defenseTeam,
              counterTeam,
              counters: solutions,
              tags: top1Tags,
              hasSafeFarm,
              def_win_rate: item.def_win_rate !== undefined ? item.def_win_rate : null,
              sample_matches: item.sample_matches !== undefined ? item.sample_matches : null,
              strategyGuide:
                bestSolution?.note && bestSolution.note.trim() !== ""
                  ? bestSolution.note
                  : "Chưa có ghi chú chiến thuật cụ thể. Hãy nạp vào Bàn Chiến Thuật để đối chiếu chi tiết!",
              mode: (item.mode as "gvg" | "arena") || selectedModeTab,
              counterCount: counterList.length,
              totalVotes,
              updatedAt: Math.max(
                item.created_at ? new Date(item.created_at).getTime() : 0,
                ...counterList.map((cnt: any) =>
                  cnt?.created_at ? new Date(cnt.created_at).getTime() : 0
                )
              ),
              isDynamic: true,
            };
          });

          // Sắp xếp các matchup có nhiều giải pháp nhất lên đầu & lưu cache cấp module độc lập theo từng mode
          mapped.sort((a, b) => (b.counterCount || 0) - (a.counterCount || 0));
          metaModuleCache[modeToFetch] = mapped;
          metaModuleCache.lastFetchedAt[modeToFetch] = Date.now();
          if (modeToFetch === "gvg") {
            const nextCount =
              metaModuleCache.gvgTotalCount === null
                ? mapped.length
                : Math.max(metaModuleCache.gvgTotalCount, mapped.length);
            metaModuleCache.gvgTotalCount = nextCount;
            setGvgTotalCount(nextCount);
          } else {
            const nextCount =
              metaModuleCache.arenaTotalCount === null
                ? mapped.length
                : Math.max(metaModuleCache.arenaTotalCount, mapped.length);
            metaModuleCache.arenaTotalCount = nextCount;
            setArenaTotalCount(nextCount);
          }
          if (!cancelled) {
            setDynamicTeams(mapped);
          }
        } else {
          metaModuleCache[modeToFetch] = [];
          metaModuleCache.lastFetchedAt[modeToFetch] = Date.now();
          if (modeToFetch === "gvg") {
            metaModuleCache.gvgTotalCount = 0;
            setGvgTotalCount(0);
          } else {
            metaModuleCache.arenaTotalCount = 0;
            setArenaTotalCount(0);
          }
          if (!cancelled) {
            setDynamicTeams([]);
          }
        }
      } catch (err) {
        console.error("Lỗi khi load Meta Tier List từ Supabase:", err);
        if (!cancelled) {
          setDynamicTeams([]);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    fetchRealMeta();
    return () => {
      cancelled = true;
    };
  }, [selectedModeTab, metaRefreshTick]);

  // Lọc theo từ khóa tìm kiếm (Tên tướng trong đội hình thủ hoặc tên meta) & Tag Chiến Thuật
  const filteredTeams = useMemo(() => {
    let list = dynamicTeams;

    // Lọc theo Tag Chiến Thuật: Lọc các đội hình thủ có ít nhất 1 giải pháp công chứa tag được chọn
    if (selectedTagFilter !== "all") {
      list = list.filter((item) =>
        item.counters.some(
          (c) => c.tags && c.tags.includes(selectedTagFilter)
        )
      );
    }

    // Lọc theo từ khóa tìm kiếm (hỗ trợ tiếng Việt không dấu)
    if (searchQuery.trim()) {
      list = list.filter((item) => {
        const matchDefenseChar = item.defenseTeam.some(
          (c) => c && matchesVietnameseSearch(c.name, searchQuery)
        );
        const matchTitle = matchesVietnameseSearch(item.name, searchQuery);
        return matchDefenseChar || matchTitle;
      });
    }

    // Sắp xếp phía User theo tiêu chí đã chọn
    const sorted = [...list];
    if (metaSortBy === "most_votes") {
      sorted.sort(
        (a, b) =>
          (b.totalVotes || 0) - (a.totalVotes || 0) ||
          (b.counterCount || 0) - (a.counterCount || 0)
      );
    } else if (metaSortBy === "recent") {
      sorted.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    } else if (metaSortBy === "least_solutions") {
      sorted.sort(
        (a, b) =>
          (a.counterCount || 0) - (b.counterCount || 0) ||
          (b.updatedAt || 0) - (a.updatedAt || 0)
      );
    } else {
      sorted.sort(
        (a, b) =>
          (b.counterCount || 0) - (a.counterCount || 0) ||
          (b.totalVotes || 0) - (a.totalVotes || 0)
      );
    }

    return sorted;
  }, [dynamicTeams, searchQuery, selectedTagFilter, metaSortBy]);

  // Reset phân trang về 15 mỗi khi đổi chế độ, từ khóa tìm kiếm, tag hoặc sắp xếp
  useEffect(() => {
    setVisibleCount(INITIAL_VISIBLE_META);
  }, [selectedModeTab, searchQuery, selectedTagFilter, metaSortBy]);

  const visibleTeams = useMemo(
    () => filteredTeams.slice(0, visibleCount),
    [filteredTeams, visibleCount]
  );
  const remainingTeamsCount = Math.max(0, filteredTeams.length - visibleCount);

  const gvgLabelCount = gvgTotalCount;
  const arenaLabelCount = arenaTotalCount;

  const toggleExpand = (id: string) => {
    setExpandedTeamId(expandedTeamId === id ? null : id);
  };

  return (
    <div className="space-y-2.5 sm:space-y-3.5">
      {/* Hàng 1: Công tắc GVG (X) / Arena (Y) — phẳng gạch chân Cyan trên Mobile (< md), giữ pill trên Desktop (md:) */}
      <div className="flex items-center justify-between gap-2">
        {/* Mobile Flat Underline Tabs */}
        <div className="grid grid-cols-2 w-full border-b border-slate-200 dark:border-slate-800 md:hidden">
          <button
            type="button"
            onClick={() => setSelectedModeTab("gvg")}
            className={`pb-2.5 pt-1 text-xs font-bold inline-flex items-center justify-center gap-1.5 border-b-2 transition-colors whitespace-nowrap ${
              selectedModeTab === "gvg"
                ? "border-cyan-500 text-cyan-600 dark:text-cyan-400"
                : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
            }`}
          >
            <GuildCrestIcon className="h-4 w-4 shrink-0" />
            <span>
              GVG{gvgLabelCount !== null ? ` (${gvgLabelCount})` : ""}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSelectedModeTab("arena")}
            className={`pb-2.5 pt-1 text-xs font-bold inline-flex items-center justify-center gap-1.5 border-b-2 transition-colors whitespace-nowrap ${
              selectedModeTab === "arena"
                ? "border-cyan-500 text-cyan-600 dark:text-cyan-400"
                : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
            }`}
          >
            <ArenaColosseumIcon className="h-4 w-4 shrink-0" />
            <span>
              Arena{arenaLabelCount !== null ? ` (${arenaLabelCount})` : ""}
            </span>
          </button>
        </div>

        {/* Desktop Pill Tabs (giữ nguyên) */}
        <div className="hidden md:inline-flex w-auto p-1 rounded-lg bg-slate-200/80 dark:bg-slate-900 border border-slate-300/80 dark:border-slate-800 shrink-0">
          <button
            type="button"
            onClick={() => setSelectedModeTab("gvg")}
            className={`min-h-[36px] flex items-center justify-center gap-1.5 rounded-md px-4 py-1.5 text-xs font-bold transition-all whitespace-nowrap ${
              selectedModeTab === "gvg"
                ? "bg-white text-cyan-700 shadow-xs dark:bg-cyan-600 dark:text-white"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            }`}
          >
            <GuildCrestIcon className="h-4 w-4 shrink-0" />
            <span>
              GVG{gvgLabelCount !== null ? ` (${gvgLabelCount})` : ""}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSelectedModeTab("arena")}
            className={`min-h-[36px] flex items-center justify-center gap-1.5 rounded-md px-4 py-1.5 text-xs font-bold transition-all whitespace-nowrap ${
              selectedModeTab === "arena"
                ? "bg-white text-cyan-700 shadow-xs dark:bg-cyan-600 dark:text-white"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            }`}
          >
            <ArenaColosseumIcon className="h-4 w-4 shrink-0" />
            <span>
              Arena{arenaLabelCount !== null ? ` (${arenaLabelCount})` : ""}
            </span>
          </button>
        </div>
      </div>

      {/* Hàng 2: Ô Tìm kiếm (flex-1) + Sắp xếp (Sort) cùng 1 hàng ngang */}
      <div className="flex items-center gap-2 w-full">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            enterKeyHint="search"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                e.currentTarget.blur();
              }
            }}
            placeholder={isVi ? "Tìm tên tướng..." : "Search hero..."}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-9 sm:h-10 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-11 text-xs text-slate-900 placeholder-slate-400 outline-none transition focus:border-cyan-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-cyan-400"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              {isVi ? "Xóa" : "Clear"}
            </button>
          )}
        </div>

        <CustomSelect
          value={metaSortBy}
          onChange={setMetaSortBy}
          align="right"
          size="sm"
          className="shrink-0"
          buttonClassName="h-9 sm:h-10 max-w-[142px] sm:max-w-none"
          icon={<ArrowUpDown className="h-3.5 w-3.5" />}
          ariaLabel={isVi ? "Sắp xếp Meta Tier List" : "Sort Meta Tier List"}
          options={[
            {
              value: "popular",
              label: isVi ? "Phổ biến nhất" : "Most Popular",
            },
            {
              value: "most_votes",
              label: isVi ? "Nhiều vote nhất" : "Most Votes",
            },
            {
              value: "recent",
              label: isVi ? "Mới cập nhật" : "Recently Updated",
            },
            {
              value: "least_solutions",
              label: isVi ? "Ít giải pháp nhất" : "Fewest Solutions",
            },
          ]}
        />
      </div>

      {/* Hàng 3: Hàng Tag lọc cuộn ngang mượt 1 hàng (giữ nguyên bộ màu phân biệt từng Tag) */}
      {tacticalTags.length > 0 && (
        <div className="w-full overflow-x-auto no-scrollbar py-0.5">
          <div className="flex flex-nowrap items-center gap-1.5 w-max">
            <button
              type="button"
              onClick={() => setSelectedTagFilter("all")}
              className={`min-h-[32px] px-3 py-1 rounded-full text-xs font-bold transition-all border shrink-0 whitespace-nowrap select-none ${
                selectedTagFilter === "all"
                  ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 border-transparent shadow-xs"
                  : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
              }`}
            >
              {t("codes_filter_all", "Tất cả")}
            </button>
            {tacticalTags.map((tag) => {
              const isActive = selectedTagFilter === tag.label;
              return (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => setSelectedTagFilter(isActive ? "all" : tag.label)}
                  style={isActive ? tag.customActiveStyle : tag.customStyle}
                  className={`min-h-[32px] px-3 py-1 rounded-full text-xs font-bold transition-all border shrink-0 whitespace-nowrap select-none ${
                    isActive
                      ? tag.activeClass
                      : `${tag.bgClass} ${tag.textClass} ${tag.borderClass} hover:opacity-85`
                  }`}
                >
                  <span>{tag.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Danh sách Meta Teams */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-12 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <Loader2 className="h-6 w-6 animate-spin text-cyan-500 mb-2" />
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isVi
              ? "Đang tải dữ liệu xếp hạng Meta từ cộng đồng..."
              : "Loading community Meta rankings..."}
          </p>
        </div>
      ) : filteredTeams.length === 0 ? (
        <div className="text-center py-12 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2 text-slate-500 dark:text-slate-400">
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
            {searchQuery
              ? isVi
                ? `Không tìm thấy đội hình Meta nào khớp với "${searchQuery}".`
                : `No Meta teams found matching "${searchQuery}".`
              : isVi
              ? `Chưa có đội hình Meta nào cho chế độ ${selectedModeTab === "gvg" ? "GVG (3 Tướng)" : "Arena (4 Tướng)"}.`
              : `No Meta teams yet for ${selectedModeTab === "gvg" ? "GVG (3 Heroes)" : "Arena (4 Heroes)"}.`}
          </p>
          <p className="text-xs text-slate-400">
            {isVi
              ? 'Hãy thiết lập và bấm "Lưu Chiến Thuật" trên Bàn Chiến Thuật để đóng góp dữ liệu đầu tiên cho cộng đồng!'
              : 'Set up your team and click "Save Strategy" on the Tactical Board to contribute!'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleTeams.map((meta, index) => {
            const isExpanded = expandedTeamId === meta.id;

            return (
              <div
                key={meta.id}
                className="rounded-xl border border-slate-200 bg-white p-3.5 sm:p-4 dark:border-slate-800 dark:bg-slate-900 transition-colors duration-150"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  {/* Info & Title: Layout tinh gọn chỉ hiển thị Hạng & Badge, chống tràn layout */}
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap min-w-0">
                      <span className="flex h-6 px-2.5 items-center justify-center rounded-lg bg-cyan-500/10 text-cyan-700 dark:text-cyan-400 text-xs font-black shrink-0 border border-cyan-500/20">
                        #{index + 1}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 shrink-0">
                        {index < 2 ? "Meta" : isVi ? "Phổ Biến" : "Popular"}
                      </span>
                      {meta.isDynamic && (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20 shrink-0">
                          {isVi ? "Cộng đồng" : "Community"}
                        </span>
                      )}

                      {/* Telemetry: Tỷ lệ thắng thủ thực tế (Ẩn nếu không có dữ liệu, không hiện 0% giả) */}
                      {meta.def_win_rate !== null && meta.def_win_rate !== undefined && (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black border flex items-center gap-1 shadow-2xs shrink-0 ${
                            meta.def_win_rate >= 18
                              ? "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/40"
                              : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/40"
                          }`}
                          title={
                            isVi
                              ? `Dữ liệu Telemetry thực chiến (${meta.sample_matches ? `${meta.sample_matches} trận` : "Đang cập nhật"})`
                              : `Telemetry match data (${meta.sample_matches ? `${meta.sample_matches} matches` : "Updating"})`
                          }
                        >
                          <span>
                            🛡️ {isVi ? "Tỷ lệ thắng thủ:" : "Def Win Rate:"} {meta.def_win_rate}%
                          </span>
                          {meta.sample_matches !== null && meta.sample_matches !== undefined && (
                            <span className="font-normal opacity-85">
                              ({meta.sample_matches} {isVi ? "trận" : "matches"})
                            </span>
                          )}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 min-w-0">
                      {meta.hasSafeFarm && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 flex items-center gap-1 shadow-2xs shrink-0 animate-in fade-in duration-150">
                          ✨ {isVi ? "Có bài Farm an toàn" : "Safe Farm Counter"}
                        </span>
                      )}

                      {meta.tags && meta.tags.length > 0 ? (
                        meta.tags.map((tagLabel) => {
                          const tagConfig = getTacticalTag(tagLabel);
                          return (
                            <span
                              key={tagLabel}
                              style={tagConfig?.customStyle}
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
                                tagConfig
                                  ? `${tagConfig.bgClass} ${tagConfig.textClass} ${tagConfig.borderClass}`
                                  : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                              }`}
                              title={isVi ? "Tag giải pháp công Top #1" : "Top counter tag"}
                            >
                              {tagLabel}
                            </span>
                          );
                        })
                      ) : !meta.hasSafeFarm ? (
                        <span className="text-[10px] text-slate-400 dark:text-slate-500 italic">
                          {isVi ? "Chưa gắn tag" : "No tags"}
                        </span>
                      ) : null}
                      <span>•</span>
                      <span className="flex items-center gap-1 shrink-0 truncate text-[11px]">
                        <Users className="h-3.5 w-3.5 text-cyan-500 shrink-0" />
                        <span>{meta.popularity}</span>
                      </span>
                    </div>
                  </div>

                  {/* 3 hoặc 4 Defense Avatars Preview */}
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 mr-1 hidden sm:inline">
                      {isVi ? "Đội thủ:" : "Defense:"}
                    </span>
                    <div className="flex items-center gap-2">
                      {meta.defenseTeam.map((c, slotIdx) => (
                        <CharacterCard
                          key={`${meta.id}-def-${c.id}-${slotIdx}`}
                          character={c}
                          bond={c.bond}
                          gears={c.gears}
                          isDraggable={false}
                          size="sm"
                        />
                      ))}
                    </div>
                  </div>

                  {/* Hàng 2 nút hành động: Xem counter (X) ▾ & Nạp vào bàn → cùng 1 hàng ngang trên Mobile */}
                  <div
                    className={`grid ${
                      meta.counters && meta.counters.length > 0
                        ? "grid-cols-2"
                        : "grid-cols-1"
                    } sm:flex sm:items-center gap-2 w-full sm:w-auto shrink-0`}
                  >
                    {meta.counters && meta.counters.length > 0 && (
                      <button
                        type="button"
                        onClick={() => toggleExpand(meta.id)}
                        className="min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/80 dark:hover:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 transition whitespace-nowrap"
                      >
                        <span>
                          {isExpanded
                            ? t("common_close", "Đóng")
                            : isVi
                            ? `Xem counter (${meta.counters.length})`
                            : `Counters (${meta.counters.length})`}
                        </span>
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5 shrink-0" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        const targetMode =
                          meta.mode ||
                          (meta.defenseTeam.filter(Boolean).length > 3
                            ? "arena"
                            : "gvg");
                        onLoadToMatchup(
                          meta.defenseTeam,
                          meta.counterTeam,
                          targetMode
                        );
                      }}
                      className="min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-600 active:scale-[0.99] px-3 sm:px-3.5 py-2 text-xs font-bold text-white transition whitespace-nowrap"
                      title={
                        isVi
                          ? "Nạp đội hình này vào Bàn Chiến Thuật và tự động kích hoạt tìm kiếm giải pháp cộng đồng!"
                          : "Load this formation onto the Tactical Board and search counters!"
                      }
                    >
                      <span className="sm:hidden">
                        {isVi ? "Nạp vào bàn" : "Load"}
                      </span>
                      <span className="hidden sm:inline">
                        {isVi ? "Nạp vào Bàn Chiến Thuật" : "Load to Board"}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                    </button>
                  </div>
                </div>

                {/* Expandable Multi-Counter Solution Panel */}
                {isExpanded && meta.counters && meta.counters.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800/80 space-y-3 animate-in fade-in slide-in-from-top-1 duration-150">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
                        <h6 className="text-xs font-bold uppercase tracking-wider text-cyan-900 dark:text-cyan-300">
                          {isVi
                            ? `Đội Hình Giải Mã Từ Cộng Đồng (${meta.counters.length})`
                            : `Community Counter Solutions (${meta.counters.length})`}
                        </h6>
                      </div>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:inline">
                        {isVi
                          ? "Sắp xếp theo độ tin cậy và số lượng bình chọn"
                          : "Sorted by confidence and community votes"}
                      </span>
                    </div>

                    {/* Danh sách các giải pháp counter (Multi-solution mapping) */}
                    <div className="space-y-3">
                      {meta.counters.map((sol, solIdx) => (
                        <div
                          key={sol.id || `sol-${solIdx}`}
                          className="rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-slate-50/70 dark:bg-slate-900/50 p-3 sm:p-3.5 transition-all hover:border-cyan-500/40"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            {/* Left: Solution rank + Characters */}
                            <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap">
                              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 text-[10px] font-black shrink-0">
                                #{solIdx + 1}
                              </span>

                              <div className="flex items-center gap-2 flex-wrap">
                                {sol.counterTeam.map((c, slotIdx) => (
                                  <CharacterCard
                                    key={`${sol.id}-c-${c.id}-${slotIdx}`}
                                    character={c}
                                    bond={c.bond}
                                    gears={c.gears}
                                    isDraggable={false}
                                    size="sm"
                                  />
                                ))}
                              </div>

                              {sol.tags && sol.tags.length > 0 && (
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

                            {/* Right: Quick actions [Tính tốc GVG] + [Nạp vào Bàn Chiến Thuật] */}
                            <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2 w-full sm:w-auto shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  const defStr = meta.defenseTeam
                                    .map((c) => c?.name || "")
                                    .filter(Boolean)
                                    .slice(0, 3)
                                    .join(",");
                                  const offStr = sol.counterTeam
                                    .map((c) => c?.name || "")
                                    .filter(Boolean)
                                    .slice(0, 3)
                                    .join(",");
                                  const gvgUrl = `/gvg?def=${encodeURIComponent(defStr)}&off=${encodeURIComponent(offStr)}`;
                                  if (!user) {
                                    setLoginPromptReason("gvg");
                                    setPendingGvgPath(gvgUrl);
                                    setLoginPromptOpen(true);
                                    return;
                                  }
                                  router.push(gvgUrl);
                                }}
                                className="min-h-[36px] w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-500/35 px-2.5 py-1.5 text-xs font-bold transition active:scale-95 whitespace-nowrap shrink-0"
                                title={
                                  isVi
                                    ? "Chuyển cặp đấu này sang Máy Tính Tốc Độ GVG để đo tốc độ"
                                    : "Open this matchup in the GVG Speed Calculator"
                                }
                              >
                                <SpeedChevronIcon className="h-4 w-4 shrink-0" />
                                <span className="sm:hidden">{isVi ? "Tính tốc" : "Speed"}</span>
                                <span className="hidden sm:inline">{t("matchup_calc_gvg", "Tính tốc GVG")}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  const targetMode =
                                    meta.mode ||
                                    (meta.defenseTeam.filter(Boolean).length > 3
                                      ? "arena"
                                      : "gvg");
                                  onLoadToMatchup(
                                    meta.defenseTeam,
                                    sol.counterTeam,
                                    targetMode
                                  );
                                }}
                                className="min-h-[36px] w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-lg bg-cyan-500/10 hover:bg-cyan-500 text-cyan-700 hover:text-white dark:text-cyan-300 dark:hover:text-white border border-cyan-500/30 px-3 py-1.5 text-xs font-bold transition active:scale-95 whitespace-nowrap shrink-0"
                                title={
                                  isVi
                                    ? "Nạp giải pháp giải mã này lên Bàn Chiến Thuật"
                                    : "Load this counter formation onto the Tactical Board"
                                }
                              >
                                <span className="sm:hidden">{isVi ? "Nạp vào bàn" : "Load"}</span>
                                <span className="hidden sm:inline">
                                  {isVi ? "Nạp vào Bàn Chiến Thuật" : "Load to Board"}
                                </span>
                                <ArrowRight className="h-3 w-3 shrink-0" />
                              </button>
                            </div>
                          </div>

                          {/* Strategy Note if any */}
                          {sol.note && sol.note.trim() !== "" && (
                            <div className="mt-2.5 pt-2 border-t border-slate-200/60 dark:border-slate-800/60 text-xs text-slate-700 dark:text-slate-300 italic">
                              "{sol.note}"
                            </div>
                          )}

                          {/* Bottom Row: Author + Static Upvote Button */}
                          <div className="mt-2.5 pt-2 border-t border-slate-200/60 dark:border-slate-800/60 flex flex-wrap items-center justify-between gap-2 text-xs">
                            {/* Author info: [Avatar nhỏ] [display_name/IGN] */}
                            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                {isVi ? "Đóng góp bởi:" : "Submitted by:"}
                              </span>
                              {(() => {
                                const authorId = sol.author_id || sol.author?.id;
                                const authorPublicName = getPublicDisplayName({
                                  id: authorId,
                                  ingame_name: sol.author?.ingame_name,
                                });
                                const avatarNode = (
                                  <UserAvatar
                                    src={getUserAvatar(sol.author)}
                                    name={authorPublicName}
                                    sizeClass="w-4 h-4"
                                    textClass="text-[9px]"
                                    className="ring-1 ring-cyan-500/30"
                                  />
                                );

                                if (authorId) {
                                  return (
                                    <Link
                                      href={`/profile/${authorId}`}
                                      className="flex items-center gap-1.5 group hover:underline"
                                    >
                                      {avatarNode}
                                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 group-hover:text-cyan-500 transition-colors">
                                        {authorPublicName}
                                      </span>
                                    </Link>
                                  );
                                }

                                return (
                                  <div className="flex items-center gap-1.5">
                                    {avatarNode}
                                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                                      {authorPublicName}
                                    </span>
                                  </div>
                                );
                              })()}
                            </div>

                            {/* Interactive upvote button [👍 Hữu ích: {votes}] hoặc Badge [Bài của bạn] */}
                            {(() => {
                              const authorId = sol.author_id || sol.author?.id;
                              const isSelf = Boolean(
                                user && authorId && authorId === user.id
                              );

                              if (isSelf) {
                                return (
                                  <div className="inline-flex items-center gap-1.5">
                                    <Link
                                      href={`/?edit=${encodeURIComponent(sol.id)}`}
                                      className="min-h-[34px] inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold bg-cyan-500/10 hover:bg-cyan-500 text-cyan-700 hover:text-white dark:text-cyan-300 dark:hover:text-white border border-cyan-500/30 transition active:scale-95 whitespace-nowrap"
                                      title={
                                        isVi
                                          ? "Nạp bài giải mã này lên Bàn Chiến Thuật để sửa (giữ nguyên lượt thích)"
                                          : "Edit this solution on Tactical Board (keeps votes)"
                                      }
                                    >
                                      <Edit3 className="h-3.5 w-3.5 shrink-0" />
                                      <span>{isVi ? "Sửa" : "Edit"}</span>
                                    </Link>
                                    <span
                                      className="min-h-[34px] inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 cursor-default select-none shadow-2xs whitespace-nowrap"
                                      title={
                                        isVi
                                          ? "Bạn là tác giả của giải pháp này (không thể tự bình chọn)"
                                          : "You authored this strategy (self-voting disabled)"
                                      }
                                    >
                                      <span>{isVi ? "Bài của bạn" : "Yours"}</span>
                                      <span className="inline-flex items-center gap-1 font-bold">
                                        <span>{sol.votes || 0}</span>
                                        <ThumbsUp className="h-3 w-3 shrink-0" />
                                      </span>
                                    </span>
                                  </div>
                                );
                              }

                              const hasVoted = votedIds.has(sol.id);
                              const isVotingThis = votingId === sol.id;
                              return (
                                <button
                                  type="button"
                                  disabled={isVotingThis}
                                  onClick={() =>
                                    handleToggleVote(
                                      sol.id,
                                      sol.votes || 0,
                                      authorId
                                    )
                                  }
                                  className={`min-h-[38px] inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold shadow-2xs transition active:scale-95 select-none ${
                                    hasVoted
                                      ? "bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30 font-bold"
                                      : "bg-white dark:bg-slate-800/90 text-slate-700 dark:text-slate-300 border border-slate-200/90 dark:border-slate-700/80 hover:border-cyan-500/50 hover:text-cyan-600 dark:hover:text-cyan-400"
                                  } disabled:opacity-60`}
                                  title={
                                    hasVoted
                                      ? isVi
                                        ? "Nhấn để hủy bình chọn"
                                        : "Click to remove vote"
                                      : isVi
                                      ? "Bình chọn giải pháp này hữu ích"
                                      : "Upvote helpful strategy"
                                  }
                                >
                                  {isVotingThis ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-500" />
                                  ) : (
                                    <ThumbsUp
                                      className={`h-3.5 w-3.5 transition-colors ${
                                        hasVoted
                                          ? "fill-cyan-500 text-cyan-500"
                                          : "text-cyan-500"
                                      }`}
                                    />
                                  )}
                                  <span>
                                    {hasVoted
                                      ? isVi
                                        ? "Đã thích:"
                                        : "Liked:"
                                      : isVi
                                      ? "Hữu ích:"
                                      : "Helpful:"}
                                  </span>
                                  <span className="font-bold">
                                    {sol.votes || 0}
                                  </span>
                                </button>
                              );
                            })()}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {remainingTeamsCount > 0 && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + INITIAL_VISIBLE_META)}
                className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-cyan-500/50 hover:text-cyan-600 dark:hover:text-cyan-400 px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 shadow-2xs transition active:scale-95"
              >
                <ChevronDown className="h-3.5 w-3.5 text-cyan-500 shrink-0" />
                <span>
                  {isVi
                    ? `Xem thêm (${remainingTeamsCount} đội hình còn lại)`
                    : `Show more (${remainingTeamsCount} remaining)`}
                </span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Toast thông báo bình chọn */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-xl bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 px-4 py-2.5 text-xs font-semibold shadow-2xl border border-slate-700 dark:border-slate-300 animate-in fade-in slide-in-from-bottom-2 duration-200">
          <AlertCircle className="h-4 w-4 text-amber-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Modal nhắc đăng nhập Google để bình chọn */}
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
              {loginPromptReason === "gvg"
                ? isVi
                  ? "Đăng nhập tài khoản để sử dụng công cụ Tính Tốc GVG miễn phí."
                  : "Sign in to your account to use the GVG Speed Calculator for free."
                : t("vote_login_desc", "Vui lòng đăng nhập Google để bình chọn giải pháp.")}
            </p>
            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              {isSupabaseConfigured && (
                <button
                  type="button"
                  onClick={() => {
                    setLoginPromptOpen(false);
                    const redirectTarget =
                      typeof window !== "undefined"
                        ? pendingGvgPath
                          ? `${window.location.origin}${pendingGvgPath}`
                          : window.location.href
                        : undefined;
                    supabase.auth.signInWithOAuth({
                      provider: "google",
                      options: {
                        redirectTo: redirectTarget,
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

      {/* Nút cuộn nhanh lên đầu trang cho cả PC & Mobile (chỉ hiện khi tab Meta đang mở) */}
      {isActive && <BackToTopButton />}
    </div>
  );
}
