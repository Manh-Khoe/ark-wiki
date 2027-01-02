"use client";

import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { User } from "@supabase/supabase-js";
import {
  CounterRecord,
  ChallengeRecord,
  ChallengeConfig,
  DEFAULT_CHALLENGE_CONFIG,
  UserChallengeQuota,
  supabase,
  isSupabaseConfigured,
  toggleCounterVote,
  fetchUserVotedCounterIds,
  getTacticalTag,
  getPublicDisplayName,
  getUserAvatar,
  generateMatchupHash,
  fetchOpenChallengeForHash,
  fetchUserChallengeQuota,
  toggleChallengeBoost,
  getMasterCharactersMap,
  getCachedMasterCharactersMap,
  resolveLiveCharacter,
} from "@/utils/supabase";
import {
  Character,
  SlotCharacter,
  EquippedCharacter,
} from "@/data/mockCharacters";
import CharacterCard from "./CharacterCard";
import UserAvatar from "@/components/ui/UserAvatar";
import {
  ThumbsUp,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  Loader2,
  Clock,
  MessageSquare,
  Check,
  AlertCircle,
  Zap,
  Lock,
  X,
  Edit3,
  Flame,
  Plus,
} from "lucide-react";
import {
  ShieldStarIcon,
  SpeedChevronIcon,
} from "@/components/icons/GameIcons";
import { useLanguage } from "@/contexts/LanguageContext";

interface CounterListProps {
  counters: CounterRecord[];
  isLoading: boolean;
  isReadyToSearch: boolean;
  mode: "gvg" | "arena";
  enemyCount: number;
  defenseTeamNames?: string[];
  defenseTeamSlots?: (EquippedCharacter | null)[];
  isResolvingChallenge?: boolean;
  onApplyCounter: (counterTeam: (string | SlotCharacter)[]) => void;
  onRefresh?: () => void;
}

export default function CounterList({
  counters,
  isLoading,
  isReadyToSearch,
  mode,
  enemyCount,
  defenseTeamNames,
  defenseTeamSlots,
  isResolvingChallenge = false,
  onApplyCounter,
  onRefresh,
}: CounterListProps) {
  const router = useRouter();
  const { language, t, user } = useLanguage();
  const isVi = language === "vi";
  const [votedIds, setVotedIds] = useState<string[]>([]);
  const [liveCharMap, setLiveCharMap] = useState<Record<string, Character>>(
    () => getCachedMasterCharactersMap() || {}
  );

  useEffect(() => {
    let active = true;
    getMasterCharactersMap().then((map) => {
      if (active && Object.keys(map).length > 0) {
        setLiveCharMap(map);
      }
    });
    return () => {
      active = false;
    };
  }, []);
  const [votingId, setVotingId] = useState<string | null>(null);
  const [localVoteCounts, setLocalVoteCounts] = useState<Record<string, number>>({});
  const [orderedIds, setOrderedIds] = useState<string[]>([]);
  const lastOrderContextRef = useRef({ defenseHash: "", sortBy: "", idKey: "" });
  const [appliedId, setAppliedId] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<"helpful" | "newest">("helpful");
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [loginPromptOpen, setLoginPromptOpen] = useState(false);
  const [loginPromptReason, setLoginPromptReason] = useState<"vote" | "gvg" | "challenge">("vote");
  const [pendingGvgPath, setPendingGvgPath] = useState<string | null>(null);

  // Challenge integration state
  const [openChallenge, setOpenChallenge] = useState<ChallengeRecord | null>(null);
  const [challengeConfig, setChallengeConfig] = useState<ChallengeConfig>(DEFAULT_CHALLENGE_CONFIG);
  const [isBoostingChallenge, setIsBoostingChallenge] = useState(false);
  const [postModalOpen, setPostModalOpen] = useState(false);
  const [challengeNote, setChallengeNote] = useState("");
  const [quotaInfo, setQuotaInfo] = useState<UserChallengeQuota | null>(null);
  const [loadingQuota, setLoadingQuota] = useState(false);
  const [submittingChallenge, setSubmittingChallenge] = useState(false);
  const [challengeFormError, setChallengeFormError] = useState<string | null>(null);

  const computeSortedIds = useCallback(
    (
      list: CounterRecord[],
      modeSort: "helpful" | "newest",
      voteMap: Record<string, number>
    ): string[] => {
      const copy = [...list];
      if (modeSort === "newest") {
        copy.sort((a, b) => {
          const tB = b.created_at ? new Date(b.created_at).getTime() : 0;
          const tA = a.created_at ? new Date(a.created_at).getTime() : 0;
          if (tB !== tA) return tB - tA;
          return (voteMap[b.id] ?? b.votes ?? 0) - (voteMap[a.id] ?? a.votes ?? 0);
        });
      } else {
        copy.sort((a, b) => {
          const vDiff =
            (voteMap[b.id] ?? b.votes ?? 0) - (voteMap[a.id] ?? a.votes ?? 0);
          if (vDiff !== 0) return vDiff;
          const tB = b.created_at ? new Date(b.created_at).getTime() : 0;
          const tA = a.created_at ? new Date(a.created_at).getTime() : 0;
          return tB - tA;
        });
      }
      return copy.map((c) => c.id);
    },
    []
  );

  const defenseHash = useMemo(() => {
    if (!isReadyToSearch) return "";
    if (defenseTeamSlots && defenseTeamSlots.length > 0) {
      return generateMatchupHash(defenseTeamSlots.map((c) => c?.name || ""));
    }
    return generateMatchupHash(defenseTeamNames || []);
  }, [isReadyToSearch, defenseTeamSlots, defenseTeamNames]);

  useEffect(() => {
    const idKey = counters.map((c) => c.id).sort().join(",");
    const prev = lastOrderContextRef.current;

    if (defenseHash !== prev.defenseHash) {
      setLocalVoteCounts({});
      setOrderedIds(computeSortedIds(counters, sortBy, {}));
      lastOrderContextRef.current = { defenseHash, sortBy, idKey };
      return;
    }

    if (sortBy !== prev.sortBy || idKey !== prev.idKey) {
      setOrderedIds(computeSortedIds(counters, sortBy, localVoteCounts));
      lastOrderContextRef.current = { defenseHash, sortBy, idKey };
    }
    // Không tự re-sort khi chỉ đổi votes (cùng defenseHash, sortBy và idKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [counters, sortBy, defenseHash, computeSortedIds]);

  const sortedCounters = useMemo(() => {
    if (counters.length === 0) return [];
    const byId = new Map<string, CounterRecord>();
    counters.forEach((c) => byId.set(c.id, c));

    const result: CounterRecord[] = [];
    const seen = new Set<string>();
    orderedIds.forEach((id) => {
      const item = byId.get(id);
      if (item) {
        result.push(item);
        seen.add(id);
      }
    });

    if (result.length < counters.length) {
      const remaining = counters.filter((c) => !seen.has(c.id));
      const fallbackIds = computeSortedIds(remaining, sortBy, localVoteCounts);
      fallbackIds.forEach((id) => {
        const item = byId.get(id);
        if (item) result.push(item);
      });
    }

    return result;
  }, [counters, orderedIds, sortBy, localVoteCounts, computeSortedIds]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Đồng bộ danh sách đã vote khi user thay đổi
  const userId = user?.id ?? null;
  useEffect(() => {
    if (!isSupabaseConfigured || !userId) {
      setVotedIds([]);
      return;
    }
    fetchUserVotedCounterIds(userId).then(setVotedIds);
  }, [userId]);

  const loadOpenChallenge = useCallback(async () => {
    if (!defenseHash || !isSupabaseConfigured) {
      setOpenChallenge(null);
      return;
    }
    const { challenge, config } = await fetchOpenChallengeForHash(defenseHash, userId);
    setChallengeConfig(config);
    setOpenChallenge(challenge);
  }, [defenseHash, userId]);

  useEffect(() => {
    loadOpenChallenge();
  }, [loadOpenChallenge]);

  useEffect(() => {
    const onChallengesUpdated = () => loadOpenChallenge();
    window.addEventListener("ark-challenges-updated", onChallengesUpdated);
    return () => window.removeEventListener("ark-challenges-updated", onChallengesUpdated);
  }, [loadOpenChallenge]);

  // Khóa cuộn nền khi mở Modal Đăng Thử Thách hoặc Modal Đăng nhập
  useEffect(() => {
    if (!postModalOpen && !loginPromptOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [postModalOpen, loginPromptOpen]);

  const handleOpenPostChallengeModal = async () => {
    if (!userId) {
      setLoginPromptReason("challenge");
      setPendingGvgPath(null);
      setLoginPromptOpen(true);
      return;
    }
    setChallengeFormError(null);
    setPostModalOpen(true);
    setLoadingQuota(true);
    const q = await fetchUserChallengeQuota(userId);
    setQuotaInfo(q);
    setChallengeConfig(q.config);
    setLoadingQuota(false);
  };

  const handleToggleOpenChallengeBoost = async () => {
    if (!openChallenge) return;
    if (!userId) {
      setLoginPromptReason("challenge");
      setPendingGvgPath(null);
      setLoginPromptOpen(true);
      return;
    }
    if (openChallenge.author_id === userId) {
      showToast(
        isVi
          ? "Bạn là người đăng thử thách này nên không thể tự +1!"
          : "You cannot boost your own challenge!"
      );
      return;
    }
    if (isBoostingChallenge) return;

    const prevBoosted = openChallenge.has_boosted;
    const prevCount = openChallenge.boosts_count;

    setIsBoostingChallenge(true);
    setOpenChallenge((prev) =>
      prev
        ? {
            ...prev,
            has_boosted: !prevBoosted,
            boosts_count: Math.max(0, prevCount + (prevBoosted ? -1 : 1)),
          }
        : null
    );

    const res = await toggleChallengeBoost(openChallenge.id, userId, prevBoosted);
    setIsBoostingChallenge(false);
    if (!res.success) {
      setOpenChallenge((prev) =>
        prev ? { ...prev, has_boosted: prevBoosted, boosts_count: prevCount } : null
      );
      showToast(res.error || "Không thể cập nhật +1 Cần giải!");
    } else {
      window.dispatchEvent(new CustomEvent("ark-challenges-updated"));
    }
  };

  const handleSubmitChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) return;
    const cleanNote = challengeNote.trim();
    if (cleanNote.length < 10) {
      setChallengeFormError(
        isVi
          ? "Ghi chú bắt buộc phải có ít nhất 10 ký tự."
          : "Challenge note must be at least 10 characters."
      );
      return;
    }

    setSubmittingChallenge(true);
    setChallengeFormError(null);
    try {
      const targetLen = mode === "arena" ? 4 : 3;
      const sourceSlots =
        defenseTeamSlots && defenseTeamSlots.length > 0
          ? defenseTeamSlots.slice(0, targetLen)
          : (defenseTeamNames || []).slice(0, targetLen).map((n) => ({ name: n }));

      const defensePayload = sourceSlots
        .map((slot, idx) =>
          slot
            ? {
                slot_index: idx + 1,
                character_name: typeof slot === "string" ? slot : slot.name,
                bond_id:
                  typeof slot === "object" && "bond" in slot ? slot.bond || null : null,
                gears:
                  typeof slot === "object" && "gears" in slot ? slot.gears || [] : [],
              }
            : null
        )
        .filter(Boolean);

      const { error } = await supabase.rpc("create_challenge", {
        p_mode: mode,
        p_matchup_hash: defenseHash,
        p_defense_team: defensePayload,
        p_note: cleanNote,
      });

      if (error) throw error;

      setPostModalOpen(false);
      setChallengeNote("");
      await loadOpenChallenge();
      window.dispatchEvent(new CustomEvent("ark-challenges-updated"));
      router.replace("/", { scroll: false });
      showToast(
        isVi
          ? "Đã đăng Thử Thách thành công! Cộng đồng sẽ sớm phá giải giúp bạn."
          : "Challenge posted! Community tacticians will help solve it soon."
      );
    } catch (err: any) {
      setChallengeFormError(
        err?.message ||
          (isVi ? "Không thể đăng Thử Thách. Vui lòng thử lại!" : "Failed to post challenge.")
      );
    } finally {
      setSubmittingChallenge(false);
    }
  };

  // Xử lý Toggle Upvote cho counter
  const handleToggleVote = async (counter: CounterRecord) => {
    if (!user) {
      setLoginPromptReason("vote");
      setPendingGvgPath(null);
      setLoginPromptOpen(true);
      showToast(
        t("vote_login_desc", "Vui lòng đăng nhập Google để bình chọn giải pháp.")
      );
      return;
    }

    const isSelfVote = counter.author_id === user.id || counter.author?.id === user.id;
    if (isSelfVote) {
      showToast(
        t("vote_self_error", "Bạn không thể tự bình chọn cho chiến thuật của chính mình!")
      );
      return;
    }

    if (votingId === counter.id) return;

    const isCurrentlyVoted = votedIds.includes(counter.id);
    const currentVotes = localVoteCounts[counter.id] ?? counter.votes ?? 0;

    // Cập nhật Optimistic UI ngay tức thì
    setVotingId(counter.id);
    if (isCurrentlyVoted) {
      setVotedIds((prev) => prev.filter((id) => id !== counter.id));
      setLocalVoteCounts((prev) => ({
        ...prev,
        [counter.id]: Math.max(0, currentVotes - 1),
      }));
    } else {
      setVotedIds((prev) => [...prev, counter.id]);
      setLocalVoteCounts((prev) => ({
        ...prev,
        [counter.id]: currentVotes + 1,
      }));
    }

    try {
      const res = await toggleCounterVote(
        counter.id,
        currentVotes,
        counter.author_id || counter.author?.id
      );

      if (!res.success) {
        // Rollback nếu thất bại
        if (isCurrentlyVoted) {
          setVotedIds((prev) => [...prev, counter.id]);
        } else {
          setVotedIds((prev) => prev.filter((id) => id !== counter.id));
        }
        setLocalVoteCounts((prev) => ({
          ...prev,
          [counter.id]: currentVotes,
        }));

        if (res.error === "AUTH_REQUIRED") {
          setLoginPromptReason("vote");
          setPendingGvgPath(null);
          setLoginPromptOpen(true);
          showToast(
            t("vote_login_desc", "Vui lòng đăng nhập Google để bình chọn giải pháp.")
          );
        } else if (res.error === "SELF_VOTE_BLOCKED") {
          showToast(
            t("vote_self_error", "Bạn không thể tự bình chọn cho chiến thuật của chính mình!")
          );
        } else {
          showToast(
            res.error ||
              (isVi
                ? "Không thể gửi bình chọn. Vui lòng thử lại!"
                : "Could not submit vote. Please try again!")
          );
        }
      } else {
        // Cập nhật số vote chính xác từ server tại chỗ (không re-sort gây nhảy bài)
        if (typeof res.newVotes === "number") {
          setLocalVoteCounts((prev) => ({
            ...prev,
            [counter.id]: res.newVotes!,
          }));
        }
      }
    } catch (err: any) {
      // Rollback nếu có exception
      if (isCurrentlyVoted) {
        setVotedIds((prev) => [...prev, counter.id]);
      } else {
        setVotedIds((prev) => prev.filter((id) => id !== counter.id));
      }
      setLocalVoteCounts((prev) => ({
        ...prev,
        [counter.id]: currentVotes,
      }));
      showToast(
        isVi
          ? "Đã có lỗi xảy ra khi xử lý bình chọn!"
          : "An error occurred while processing your vote!"
      );
    } finally {
      setVotingId(null);
    }
  };

  // Xử lý áp dụng counter vào phe ta
  const handleApply = (counter: CounterRecord) => {
    setAppliedId(counter.id);
    onApplyCounter(counter.counter_team);
    setTimeout(() => setAppliedId(null), 2000);
  };

  const targetCount = mode === "gvg" ? 3 : 4;

  return (
    <div className="w-full border-t border-slate-200 dark:border-slate-800/80 pt-3.5 md:rounded-xl md:border md:border-slate-200 md:dark:border-slate-800 md:bg-white md:dark:bg-slate-900 md:p-4 space-y-3.5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
            <ShieldStarIcon className="h-4 w-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
            <span>{isVi ? "Đội Hình Giải Mã Cộng Đồng" : "Community Counter Solutions"}</span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20">
              {counters.length} {isVi ? "giải pháp" : "solutions"}
            </span>
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {mode === "gvg"
              ? isVi
                ? "Chế độ GVG (Thủ tối đa 3 tướng)"
                : "GVG Mode (Up to 3 defense heroes)"
              : isVi
              ? "Chế độ Arena (Thủ 4 tướng)"
              : "Arena Mode (4 defense heroes)"}{" "}
            •{" "}
            {sortBy === "newest"
              ? isVi
                ? "Sắp xếp mới nhất"
                : "Sorted by newest"
              : isVi
              ? "Sắp xếp theo độ hữu ích"
              : "Sorted by helpfulness"}
          </p>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
          {isLoading && (
            <div className="flex items-center gap-1.5 text-xs text-cyan-600 dark:text-cyan-400 font-semibold animate-pulse">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span className="hidden sm:inline">{isVi ? "Đang tìm..." : "Searching..."}</span>
            </div>
          )}

          {counters.length > 1 && (
            <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setSortBy("helpful")}
                className={`min-h-[28px] px-2.5 py-1 rounded-md text-[11px] font-bold transition-all whitespace-nowrap ${
                  sortBy === "helpful"
                    ? "bg-white dark:bg-slate-800 text-cyan-600 dark:text-cyan-400 shadow-2xs"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                {isVi ? "Hữu ích nhất" : "Most Helpful"}
              </button>
              <button
                type="button"
                onClick={() => setSortBy("newest")}
                className={`min-h-[28px] px-2.5 py-1 rounded-md text-[11px] font-bold transition-all whitespace-nowrap ${
                  sortBy === "newest"
                    ? "bg-white dark:bg-slate-800 text-cyan-600 dark:text-cyan-400 shadow-2xs"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                {isVi ? "Mới nhất" : "Newest"}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Nếu đội hình phòng thủ đã chọn đang có Thử Thách mở (ẩn khi đang phá giải để tránh lặp Banner) */}
      {isReadyToSearch && openChallenge && !isResolvingChallenge && (
        <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 dark:bg-amber-950/25 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap font-bold text-amber-800 dark:text-amber-200">
              <Flame className="h-3.5 w-3.5 text-amber-500 shrink-0" />
              <span>
                {isVi
                  ? "Đội hình này đang có Thử Thách mở"
                  : "An open Challenge already exists for this defense"}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[10px] font-black">
                {1 + openChallenge.boosts_count >= challengeConfig.x3_boost_threshold
                  ? "x3 (+60đ)"
                  : "x2 (+40đ)"}
              </span>
            </div>
            <p className="text-[11px] text-amber-700/90 dark:text-amber-300/85 truncate">
              &ldquo;{openChallenge.note}&rdquo;
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={
                Boolean(userId && openChallenge.author_id === userId) ||
                isBoostingChallenge
              }
              onClick={handleToggleOpenChallengeBoost}
              title={
                userId && openChallenge.author_id === userId
                  ? isVi
                    ? "Bạn là người đăng thử thách này"
                    : "You posted this challenge"
                  : isVi
                  ? "Bấm +1 nếu bạn cũng cần giải đội hình này"
                  : "Click +1 if you also need a solution"
              }
              className={`min-h-[32px] inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold border transition whitespace-nowrap disabled:opacity-55 disabled:cursor-not-allowed ${
                openChallenge.has_boosted
                  ? "bg-amber-500 text-white border-amber-600 shadow-2xs"
                  : "bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-300 border-amber-500/40 hover:bg-amber-500/15"
              }`}
            >
              {isBoostingChallenge ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <ThumbsUp
                  className={`h-3 w-3 ${openChallenge.has_boosted ? "fill-current" : ""}`}
                />
              )}
              <span>
                +1 {isVi ? "Cần giải" : "Need"} ({1 + openChallenge.boosts_count})
              </span>
            </button>

            <Link
              href="/challenges"
              className="min-h-[32px] inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 dark:text-amber-200 hover:underline whitespace-nowrap"
            >
              <span>{isVi ? "Xem ở trang Thử Thách" : "View Challenges"}</span>
              <ArrowRight className="h-3 w-3 shrink-0" />
            </Link>
          </div>
        </div>
      )}

      {/* Case 1: Chưa xếp đủ số tướng địch quy định */}
      {!isReadyToSearch ? (
        <div className="flex flex-col items-center justify-center py-6 md:py-8 text-center px-3 md:px-4 md:rounded-xl md:border md:border-dashed md:border-slate-200 md:dark:border-slate-800 md:bg-slate-50/50 md:dark:bg-slate-950/40">
          <Sparkles className="h-7 w-7 text-cyan-500/60 mb-2" />
          <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300">
            {isVi ? "Tự động tìm kiếm giải pháp khắc chế" : "Automatic Counter Lookup"}
          </h4>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 max-w-md">
            {isVi ? (
              <>
                Hãy xếp đủ <b className="text-rose-500">{targetCount} tướng địch</b> trên Bàn Chiến Thuật (hiện có: {enemyCount}/{targetCount}). Hệ thống sẽ tự động tra cứu các đội hình phá tháp tối ưu nhất từ cộng đồng!
              </>
            ) : (
              <>
                Select <b className="text-rose-500">{targetCount} defense heroes</b> on the Tactical Board (current: {enemyCount}/{targetCount}) to automatically look up community-verified counters!
              </>
            )}
          </p>
        </div>
      ) : isLoading ? (
        /* Case 2: Đang tải kết quả từ Supabase */
        <div className="flex flex-col items-center justify-center py-10 space-y-2">
          <Loader2 className="h-6 w-6 animate-spin text-cyan-500" />
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isVi
              ? "Đang đối chiếu dữ liệu đội hình với máy chủ..."
              : "Querying server formations..."}
          </p>
        </div>
      ) : counters.length === 0 ? (
        /* Case 3: Đã tìm nhưng chưa có ai chia sẻ */
        <div className="flex flex-col items-center justify-center py-8 text-center px-4 rounded-xl border border-dashed border-amber-200 dark:border-amber-900/40 bg-amber-50/30 dark:bg-amber-950/15 space-y-2.5">
          <AlertCircle className="h-7 w-7 text-amber-500" />
          <h4 className="text-xs font-bold text-amber-900 dark:text-amber-300">
            {isVi ? "Chưa có giải pháp nào cho thế trận này" : "No counters submitted for this defense yet"}
          </h4>
          <p className="text-[11px] text-amber-700/80 dark:text-amber-400/80 max-w-md">
            {isVi ? (
              <>
                Bạn đã phá được đội hình này chưa? Hãy xếp đội hình phe Ta và bấm nút <b className="text-cyan-600 dark:text-cyan-400">&quot;Lưu Chiến Thuật&quot;</b> để chia sẻ cho cộng đồng!
              </>
            ) : (
              <>
                Know how to beat this team? Place your offense heroes and click <b className="text-cyan-600 dark:text-cyan-400">&quot;Save Strategy&quot;</b> to share it!
              </>
            )}
          </p>
          {!openChallenge && !isResolvingChallenge && (
            <button
              type="button"
              onClick={handleOpenPostChallengeModal}
              className="mt-1 min-h-[36px] inline-flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 active:scale-95 px-4 py-2 text-xs font-bold text-white shadow-xs transition"
            >
              <Flame className="h-3.5 w-3.5 shrink-0" />
              <span>
                {isVi
                  ? "Chưa có cách giải? Đăng Thử Thách nhờ cộng đồng"
                  : "No counter yet? Post a Challenge to ask the community"}
              </span>
            </button>
          )}
        </div>
      ) : (
        /* Case 4: Hiển thị danh sách giải pháp theo lựa chọn sắp xếp */
        <div className="space-y-3">
          {sortedCounters.map((item, index) => {
            const hasVoted = votedIds.includes(item.id);
            const isVotingThis = votingId === item.id;
            const currentVotes = localVoteCounts[item.id] ?? item.votes ?? 0;
            const isApplied = appliedId === item.id;

            return (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 p-2.5 sm:p-4 hover:border-cyan-500/40 dark:hover:border-cyan-500/40 transition-all duration-150"
              >
                {/* Top Info Row: Rank + Tags + [Bài của bạn / Hữu ích] */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2.5 border-b border-slate-200/70 dark:border-slate-800/70">
                  <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-cyan-500/10 text-cyan-700 dark:text-cyan-400 text-[10px] font-black shrink-0">
                      #{index + 1}
                    </span>

                    {item.tags && item.tags.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1">
                        {item.tags.map((tagLabel) => {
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

                  {/* Badge [Bài của bạn] hoặc Nút Vote [👍 Hữu ích] nằm gọn trên hàng thông tin phía trên */}
                  <div className="shrink-0">
                    {(() => {
                      const isSelf = Boolean(
                        user &&
                          (item.author_id === user.id ||
                            item.author?.id === user.id)
                      );

                      if (isSelf) {
                        return (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                router.push(`/?edit=${encodeURIComponent(item.id)}`);
                                document
                                  .getElementById("tactical-board-top")
                                  ?.scrollIntoView({ behavior: "smooth", block: "start" });
                              }}
                              className="min-h-[30px] inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold bg-cyan-500/10 hover:bg-cyan-500 text-cyan-700 hover:text-white dark:text-cyan-300 dark:hover:text-white border border-cyan-500/30 transition active:scale-95 whitespace-nowrap"
                              title={
                                isVi
                                  ? "Nạp bài giải mã này lên Bàn Chiến Thuật để chỉnh sửa (giữ nguyên lượt thích)"
                                  : "Edit this solution on the Tactical Board (keeps votes)"
                              }
                            >
                              <Edit3 className="h-3 w-3 shrink-0" />
                              <span>{isVi ? "Sửa" : "Edit"}</span>
                            </button>

                            <span
                              className="min-h-[30px] inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 cursor-default select-none shadow-2xs whitespace-nowrap"
                              title={
                                isVi
                                  ? "Bạn là tác giả của giải pháp này (không thể tự bình chọn)"
                                  : "You authored this strategy (self-voting disabled)"
                              }
                            >
                              <span>{isVi ? "Bài của bạn" : "Yours"}</span>
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded bg-slate-200/70 dark:bg-slate-700/70 text-[10px] font-black">
                                <span>{currentVotes}</span>
                                <ThumbsUp className="h-3 w-3 shrink-0" />
                              </span>
                            </span>
                          </div>
                        );
                      }

                      return (
                        <button
                          type="button"
                          disabled={isVotingThis}
                          onClick={() => handleToggleVote(item)}
                          className={`min-h-[30px] inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all select-none active:scale-95 disabled:opacity-60 whitespace-nowrap ${
                            hasVoted
                              ? "bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30 shadow-xs"
                              : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-cyan-500 hover:text-cyan-600 dark:hover:text-cyan-400"
                          }`}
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
                            <Loader2 className="h-3 w-3 animate-spin text-cyan-500" />
                          ) : (
                            <ThumbsUp
                              className={`h-3 w-3 ${
                                hasVoted ? "fill-cyan-500 text-cyan-500" : ""
                              }`}
                            />
                          )}
                          <span>
                            {hasVoted
                              ? isVi
                                ? "Đã thích"
                                : "Liked"
                              : isVi
                              ? "Hữu ích"
                              : "Helpful"}
                          </span>
                          <span className="px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-black">
                            {currentVotes}
                          </span>
                        </button>
                      );
                    })()}
                  </div>
                </div>

                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  {/* Left: 3-4 Ally Character Cards preview */}
                  <div
                    className={`flex items-center flex-wrap ${
                      item.counter_team.length > 3 ? "gap-1.5 sm:gap-2" : "gap-2"
                    }`}
                  >
                    {item.counter_team.map((entry, slotIdx) => {
                      const name = typeof entry === "string" ? entry : entry?.name;
                      const bond = typeof entry === "object" ? entry?.bond : null;
                      const gears = typeof entry === "object" ? entry?.gears : [];
                      const char = resolveLiveCharacter(name || "", liveCharMap);
                      return char ? (
                        <CharacterCard
                          key={`${item.id}-char-${slotIdx}`}
                          character={char}
                          bond={bond}
                          gears={gears}
                          isDraggable={false}
                          size="sm"
                        />
                      ) : (
                        <div
                          key={`${item.id}-empty-${slotIdx}`}
                          className="w-14 sm:w-16 flex flex-col items-center"
                        >
                          <div className="aspect-square w-full rounded-md border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center bg-slate-100/50 dark:bg-slate-900/50">
                            <span className="text-[9px] text-slate-400">Trống</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Footer Actions: Gọn 1 hàng (Dùng đội hình này ưu tiên + Tính tốc gọn bên cạnh) */}
                  <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full lg:w-auto shrink-0">
                    {/* Nút [Tính tốc] */}
                    <button
                      type="button"
                      onClick={() => {
                        const defStr = (defenseTeamNames && defenseTeamNames.length > 0)
                          ? defenseTeamNames.slice(0, 3).join(",")
                          : "";
                        const offList = (item.counter_team || [])
                          .map((c) => (typeof c === "string" ? c : c?.name || ""))
                          .filter(Boolean)
                          .slice(0, 3);
                        const offStr = offList.join(",");
                        const gvgUrl = `/gvg?def=${encodeURIComponent(defStr)}&off=${encodeURIComponent(offStr)}`;
                        if (!user) {
                          setLoginPromptReason("gvg");
                          setPendingGvgPath(gvgUrl);
                          setLoginPromptOpen(true);
                          return;
                        }
                        router.push(gvgUrl);
                      }}
                      className="min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 sm:px-3 py-1.5 text-xs font-bold transition-all bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/20 active:scale-95 select-none whitespace-nowrap"
                      title={
                        isVi
                          ? "Chuyển cặp đấu này sang Máy Tính Tốc Độ GVG để đo tốc độ"
                          : "Send matchup to GVG Speed Calculator"
                      }
                    >
                      <SpeedChevronIcon className="h-4 w-4 shrink-0" />
                      <span>{isVi ? "Tính tốc" : "Speed Calc"}</span>
                    </button>

                    {/* Nút [Dùng đội hình này] (Ưu tiên) */}
                    <button
                      type="button"
                      onClick={() => handleApply(item)}
                      className={`min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl px-3 sm:px-3.5 py-1.5 text-xs font-bold transition-all shadow-xs select-none whitespace-nowrap ${
                        isApplied
                          ? "bg-emerald-500 text-white shadow-emerald-500/20"
                          : "bg-cyan-500 hover:bg-cyan-600 active:scale-95 text-white shadow-cyan-500/20"
                      }`}
                      title={
                        isVi
                          ? "Nạp tướng này lên phe Ta trên Bàn Chiến Thuật để sẵn sàng tác chiến"
                          : "Load these heroes onto your Offense slots"
                      }
                    >
                      {isApplied ? (
                        <>
                          <Check className="h-3.5 w-3.5 shrink-0" />
                          <span>{isVi ? "Đã áp dụng!" : "Applied!"}</span>
                        </>
                      ) : (
                        <>
                          <span>{isVi ? "Dùng đội hình này" : "Use this team"}</span>
                          <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Strategy Note */}
                {item.note && item.note.trim() !== "" && (
                  <div className="mt-2.5 pt-2 border-t border-slate-200/80 dark:border-gray-800 flex items-start gap-2 text-xs text-gray-900 dark:text-gray-100">
                    <MessageSquare className="h-3.5 w-3.5 text-amber-500 shrink-0 mt-0.5" />
                    <p className="leading-relaxed flex-1 italic text-[11.5px] text-gray-800 dark:text-gray-200">
                      "{item.note}"
                    </p>
                  </div>
                )}

                {/* Author Attribution & Timestamp */}
                <div className="mt-2 pt-2 border-t border-slate-200/60 dark:border-slate-800/60 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                    <span className="text-[11px]">{isVi ? "Đóng góp bởi:" : "Submitted by:"}</span>
                    {(() => {
                      const authorId = item.author_id || item.author?.id;
                      const authorPublicName = getPublicDisplayName({
                        id: authorId,
                        ingame_name: item.author?.ingame_name,
                      });
                      const avatarNode = (
                        <UserAvatar
                          src={getUserAvatar(item.author)}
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
                            <span className="font-semibold text-slate-700 dark:text-slate-200 text-xs group-hover:text-cyan-500 transition-colors">
                              {authorPublicName}
                            </span>
                          </Link>
                        );
                      }

                      return (
                        <div className="flex items-center gap-1.5">
                          {avatarNode}
                          <span className="font-semibold text-slate-700 dark:text-slate-200 text-xs">
                            {authorPublicName}
                          </span>
                        </div>
                      );
                    })()}
                  </div>

                  {item.created_at && (
                    <span className="text-[10px] text-gray-500 dark:text-gray-400 flex items-center gap-1 shrink-0">
                      <Clock className="h-3 w-3" />
                      {new Date(item.created_at).toLocaleDateString(isVi ? "vi-VN" : "en-US")}
                    </span>
                  )}
                </div>
              </div>
            );
          })}

          {!openChallenge && !isResolvingChallenge && (
            <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <span className="text-slate-600 dark:text-slate-300 font-medium">
                {isVi
                  ? "Thiếu tướng hoặc chưa đánh được? Đăng Thử Thách xin phương án khác"
                  : "Missing heroes or still stuck? Post a Challenge for alternative counters"}
              </span>
              <button
                type="button"
                onClick={handleOpenPostChallengeModal}
                className="min-h-[32px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500 hover:text-white text-amber-700 dark:text-amber-300 border border-amber-500/35 px-3 py-1 text-[11px] font-bold transition shrink-0 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" />
                <span>{isVi ? "Đăng Thử Thách" : "Post Challenge"}</span>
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
                : loginPromptReason === "challenge"
                ? isVi
                  ? "Vui lòng đăng nhập Google để đăng hoặc bấm +1 ủng hộ Thử Thách."
                  : "Please sign in with Google to post or boost Challenges."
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
      {/* Modal Đăng Thử Thách */}
      {postModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => !submittingChallenge && setPostModalOpen(false)}
        >
          <div
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/15 text-amber-500 border border-amber-500/30">
                  <Flame className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    {isVi ? "Đăng Thử Thách Giải Mã" : "Post a Counter Challenge"}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {mode === "arena" ? "Arena 4v4" : "GVG 3v3"} •{" "}
                    {isVi
                      ? "Người đầu tiên phá giải nhận thưởng x2–x3 điểm"
                      : "First solver receives x2–x3 bonus points"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={submittingChallenge}
                onClick={() => setPostModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Tóm tắt đội hình thủ đang chọn */}
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-2">
              <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-rose-500 block">
                {isVi ? "Đội Hình Phòng Thủ Cần Phá:" : "Target Defense Team:"}
              </span>
              <div className="flex items-center flex-wrap gap-1.5">
                {(defenseTeamSlots && defenseTeamSlots.length > 0
                  ? defenseTeamSlots.filter((s): s is EquippedCharacter => Boolean(s))
                  : (defenseTeamNames || [])
                      .map((n) => resolveLiveCharacter(n, liveCharMap))
                      .filter((c): c is EquippedCharacter => Boolean(c))
                ).map((entry, i) => (
                  <CharacterCard
                    key={`ch-def-${i}`}
                    character={entry}
                    bond={entry.bond ?? null}
                    gears={entry.gears ?? []}
                    isDraggable={false}
                    size="sm"
                  />
                ))}
              </div>
            </div>

            {/* Hạn mức cá nhân đọc từ system_settings */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-cyan-500/5 border border-cyan-500/20 text-[11px]">
              <span className="font-semibold text-slate-600 dark:text-slate-300">
                {isVi ? "Hạn mức đăng của bạn:" : "Your posting quota:"}
              </span>
              {loadingQuota ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-500" />
              ) : (
                <div className="flex items-center gap-2 font-bold">
                  <span className="text-amber-600 dark:text-amber-400">
                    {isVi ? "Đang mở:" : "Open:"}{" "}
                    {quotaInfo?.openCount ?? 0}/{challengeConfig.max_open_per_user}
                  </span>
                  <span className="text-slate-300 dark:text-slate-700">•</span>
                  <span className="text-cyan-600 dark:text-cyan-400">
                    {isVi ? "Hôm nay:" : "Today:"}{" "}
                    {quotaInfo?.dailyCount ?? 0}/{challengeConfig.max_daily_per_user}
                  </span>
                </div>
              )}
            </div>

            {/* Ghi chú bắt buộc */}
            <form onSubmit={handleSubmitChallenge} className="space-y-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    {isVi
                      ? "Mô tả tình huống / Ghi chú bắt buộc"
                      : "Situation Note (Required)"}{" "}
                    <span className="text-rose-500">*</span>
                  </label>
                  <span
                    className={`text-[10.5px] font-mono font-bold ${
                      challengeNote.trim().length >= 10
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-slate-400"
                    }`}
                  >
                    {challengeNote.trim().length}/10+
                  </span>
                </div>
                <textarea
                  rows={3}
                  required
                  value={challengeNote}
                  onChange={(e) => setChallengeNote(e.target.value)}
                  placeholder={
                    isVi
                      ? "Địch ~290 tốc, mình không có Obsidian..."
                      : "Enemy ~290 SPD, I don't have Obsidian..."
                  }
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-3 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
                />
              </div>

              {challengeFormError && (
                <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                  {challengeFormError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={submittingChallenge}
                  onClick={() => setPostModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300"
                >
                  {t("common_cancel", "Hủy")}
                </button>
                <button
                  type="submit"
                  disabled={
                    submittingChallenge || challengeNote.trim().length < 10
                  }
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submittingChallenge ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Flame className="h-3.5 w-3.5" />
                  )}
                  <span>{isVi ? "Đăng Thử Thách" : "Post Challenge"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

