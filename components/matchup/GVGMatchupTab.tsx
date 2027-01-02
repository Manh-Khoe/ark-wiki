"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { User } from "@supabase/supabase-js";
import {
  Character,
  EquippedCharacter,
  SlotCharacter,
} from "@/data/mockCharacters";
import DroppableSlot from "./DroppableSlot";
import {
  CrossedSwordsIcon,
  ShieldStarIcon,
  SpeedChevronIcon,
  GuildCrestIcon,
  ArenaColosseumIcon,
} from "@/components/icons/GameIcons";
import CounterList from "./CounterList";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  supabase,
  isSupabaseConfigured,
  generateMatchupHash,
  CounterRecord,
  TeamMemberRecord,
  reconstructTeamFromMembers,
  TACTICAL_TAGS,
  fetchMasterTags,
  fetchOpenChallengesCount,
  fetchChallengeConfig,
  DEFAULT_CHALLENGE_CONFIG,
  getPublicDisplayName,
  TacticalTag,
  sanitizeTextInput,
  getMasterCharactersMap,
  resolveLiveCharacter,
} from "@/utils/supabase";
import {
  ArrowUpDown,
  Trash2,
  Copy,
  Check,
  FileText,
  ChevronDown,
  ChevronUp,
  CloudUpload,
  Loader2,
  Lock,
  Tag,
  MoreHorizontal,
  Edit3,
  X,
  Flame,
  ArrowRight,
} from "lucide-react";

interface GVGMatchupTabProps {
  mode: "gvg" | "arena";
  onModeChange: (mode: "gvg" | "arena") => void;
  enemyTeam: (EquippedCharacter | null)[];
  allyTeam: (EquippedCharacter | null)[];
  onRemoveSlot: (slotId: string) => void;
  onOpenEquipment?: (slotId: string) => void;
  onClearEnemy: () => void;
  onClearAlly: () => void;
  onSwapTeams: () => void;
  onClearAll: () => void;
  onApplyCounterTeam: (counterTeam: (string | SlotCharacter)[]) => void;
  onSelectSlot?: (slotId: string, teamType: "enemy" | "ally" | "neutral", slotIndex: number) => void;
  selectedSlotId?: string | null;
  editCounterId?: string | null;
  onEditingStateChange?: (isEditing: boolean) => void;
  onLoadEditMatchup?: (
    defenseTeam: (EquippedCharacter | null)[],
    offenseTeam: (EquippedCharacter | null)[],
    targetMode: "gvg" | "arena"
  ) => void;
  challengeId?: string | null;
  onSolvingChallengeStateChange?: (isSolving: boolean) => void;
  onLoadChallengeMatchup?: (
    defenseTeam: (EquippedCharacter | null)[],
    targetMode: "gvg" | "arena"
  ) => void;
}

export default function GVGMatchupTab({
  mode,
  onModeChange,
  enemyTeam,
  allyTeam,
  onRemoveSlot,
  onOpenEquipment,
  onClearEnemy,
  onClearAlly,
  onSwapTeams,
  onClearAll,
  onApplyCounterTeam,
  onSelectSlot,
  selectedSlotId,
  editCounterId,
  onEditingStateChange,
  onLoadEditMatchup,
  challengeId,
  onSolvingChallengeStateChange,
  onLoadChallengeMatchup,
}: GVGMatchupTabProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isPostChallengeQuery = searchParams.get("post_challenge") === "1";
  const [showPostChallengeHint, setShowPostChallengeHint] = useState(false);
  const { language, t, user, userRole, isAuthLoading } = useLanguage();
  const isVi = language === "vi";
  const canContribute =
    Boolean(user) && (userRole === "contributor" || userRole === "admin");
  const isRoleSyncing = isAuthLoading || (Boolean(user) && userRole === null);

  const [editingCounter, setEditingCounter] = useState<{
    id: string;
    matchupId: string;
    authorId: string | null;
    votes: number;
  } | null>(null);
  const [isLoadingEdit, setIsLoadingEdit] = useState(false);
  const loadedEditIdRef = useRef<string | null>(null);
  const [activeChallenge, setActiveChallenge] = useState<{
    id: string;
    matchupId: string;
    authorId: string;
    authorName: string;
    note: string;
    mode: "gvg" | "arena";
    totalNeeds: number;
    x3Threshold: number;
    multiplier: 2 | 3;
  } | null>(null);
  const [isLoadingChallenge, setIsLoadingChallenge] = useState(false);
  const loadedChallengeIdRef = useRef<string | null>(null);
  const dismissedChallengeIdsRef = useRef<Set<string>>(new Set());
  const challengeLoadSeqRef = useRef(0);
  const [gvgLoginPromptUrl, setGvgLoginPromptUrl] = useState<string | null>(null);

  // Dọn ?post_challenge=1 khỏi URL sau khi đã nhận tín hiệu hiển thị hướng dẫn
  useEffect(() => {
    if (isPostChallengeQuery) {
      setShowPostChallengeHint(true);
      router.replace("/", { scroll: false });
    }
  }, [isPostChallengeQuery, router]);

  // Khóa cuộn nền khi mở modal đăng nhập GVG
  useEffect(() => {
    if (!gvgLoginPromptUrl) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [gvgLoginPromptUrl]);

  const isEditing = Boolean(editingCounter);
  const isSolvingChallenge = Boolean(activeChallenge);
  const isDefenseLocked = isEditing || isSolvingChallenge;
  const currentUserId = user?.id ?? null;
  const canSaveOrUpdate = isEditing
    ? Boolean(user && (editingCounter?.authorId === user.id || userRole === "admin"))
    : canContribute;

  const [strategyNote, setStrategyNote] = useState("");
  const [showNote, setShowNote] = useState(false);
  const [mobileActionsOpen, setMobileActionsOpen] = useState(false);
  const mobileActionsRef = useRef<HTMLDivElement>(null);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [tacticalTags, setTacticalTags] = useState<TacticalTag[]>([]);
  const [copied, setCopied] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [openChallengesCount, setOpenChallengesCount] = useState(0);
  const [saveStatus, setSaveStatus] = useState<{
    type: "idle" | "success" | "error" | "warning";
    message: string;
  }>({ type: "idle", message: "" });

  // Tải danh sách Tag động từ master_tags & đếm Thử Thách đang mở
  useEffect(() => {
    fetchMasterTags().then(setTacticalTags);
    const loadOpenChallenges = () => {
      fetchOpenChallengesCount().then(setOpenChallengesCount);
    };
    loadOpenChallenges();
    window.addEventListener("ark-challenges-updated", loadOpenChallenges);
    return () =>
      window.removeEventListener("ark-challenges-updated", loadOpenChallenges);
  }, []);

  const toggleTag = (tagLabel: string) => {
    setSelectedTags((prev) =>
      prev.includes(tagLabel)
        ? prev.filter((tag) => tag !== tagLabel)
        : [...prev, tagLabel]
    );
  };

  // State phục vụ Auto-Search & Crowdsourced Counters (Phần 3)
  const [counters, setCounters] = useState<CounterRecord[]>([]);
  const [isLoadingCounters, setIsLoadingCounters] = useState(false);
  const lastSearchedHashRef = useRef<string>("");
  const countersCountRef = useRef<number>(0);

  useEffect(() => {
    countersCountRef.current = counters.length;
  }, [counters.length]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        mobileActionsRef.current &&
        !mobileActionsRef.current.contains(e.target as Node)
      ) {
        setMobileActionsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Đếm số tướng mỗi bên
  const isGvg = mode === "gvg";
  const requiredEnemyCount = isGvg ? 3 : 4;
  const enemyCount = enemyTeam.slice(0, requiredEnemyCount).filter(Boolean).length;
  const allyCount = allyTeam.slice(0, requiredEnemyCount).filter(Boolean).length;
  const isReadyToSearch = enemyCount === requiredEnemyCount;

  // AUTO-SEARCH: Lắng nghe thay đổi của enemyTeam và mode (hỗ trợ forceRefresh sau khi Lưu Chiến Thuật)
  const fetchCounters = useCallback(
    async (forceRefresh = false) => {
      if (!isReadyToSearch) {
        setCounters([]);
        setIsLoadingCounters(false);
        lastSearchedHashRef.current = "";
        return;
      }

      const currentHash = generateMatchupHash(
        enemyTeam.slice(0, requiredEnemyCount).map((c) => c?.name || "")
      );

      // Tránh gọi API lặp lại nếu mã hash không đổi (trừ khi forceRefresh sau khi lưu bài mới)
      if (
        !forceRefresh &&
        currentHash === lastSearchedHashRef.current &&
        countersCountRef.current > 0
      ) {
        return;
      }

      if (!isSupabaseConfigured) {
        setCounters([]);
        return;
      }

      setIsLoadingCounters(true);
      lastSearchedHashRef.current = currentHash;

    try {
      // 1. Tìm đề bài qua matchup_hash
      const { data: matchup, error: matchupErr } = await supabase
        .from("matchups")
        .select("id")
        .eq("matchup_hash", currentHash)
        .maybeSingle();

      if (matchupErr) {
        console.warn("Lỗi tra cứu matchup hash:", matchupErr);
      }

      if (matchup?.id) {
        // 2. Tìm danh sách đáp án giải mã theo votes DESC (kèm profiles tác giả)
        let counterRecords: any[] = [];
        try {
          const { data: recordsWithProfile, error: profileErr } = await supabase
            .from("counters")
            .select("*, profiles(id, display_name, avatar_url, custom_avatar_url, ingame_name)")
            .eq("matchup_id", matchup.id)
            .order("votes", { ascending: false });

          if (!profileErr && recordsWithProfile) {
            counterRecords = recordsWithProfile;
          } else {
            const { data: fallbackWithProfile, error: fallbackErr } = await supabase
              .from("counters")
              .select("*, profiles(id, display_name, avatar_url, ingame_name)")
              .eq("matchup_id", matchup.id)
              .order("votes", { ascending: false });
            if (!fallbackErr && fallbackWithProfile) {
              counterRecords = fallbackWithProfile;
            } else {
              const { data: plainRecords, error: counterErr } = await supabase
                .from("counters")
                .select("*")
                .eq("matchup_id", matchup.id)
                .order("votes", { ascending: false });
              if (counterErr) throw counterErr;
              counterRecords = plainRecords || [];
            }
          }
        } catch {
          const { data: plainRecords } = await supabase
            .from("counters")
            .select("*")
            .eq("matchup_id", matchup.id)
            .order("votes", { ascending: false });
          counterRecords = plainRecords || [];
        }

        if (counterRecords && counterRecords.length > 0) {
          const counterIds = counterRecords.map((c: any) => c.id);

          // 3. Query các tướng tấn công từ bảng team_members
          const { data: members, error: membersErr } = await supabase
            .from("team_members")
            .select("*")
            .in("parent_id", counterIds)
            .eq("team_type", "offense")
            .order("slot_index", { ascending: true });

          if (!membersErr && members && members.length > 0) {
            // Nhóm theo parent_id
            const membersByParent = new Map<string, TeamMemberRecord[]>();
            members.forEach((m: TeamMemberRecord) => {
              const list = membersByParent.get(m.parent_id) || [];
              list.push(m);
              membersByParent.set(m.parent_id, list);
            });

            const enrichedCounters: CounterRecord[] = counterRecords.map((c: any) => {
              const profileObj = Array.isArray(c.profiles) ? c.profiles[0] : c.profiles;
              const author = profileObj
                ? {
                    id: profileObj.id || c.author_id,
                    display_name: profileObj.display_name || "Thành viên cộng đồng",
                    avatar_url: profileObj.avatar_url || "",
                    custom_avatar_url: profileObj.custom_avatar_url || null,
                    ingame_name: profileObj.ingame_name || null,
                  }
                : null;

              return {
                ...c,
                author,
                counter_team: membersByParent.has(c.id)
                  ? reconstructTeamFromMembers(membersByParent.get(c.id)!)
                  : (c.counter_team || []),
              };
            });
            setCounters(enrichedCounters);
          } else {
            const enrichedCounters: CounterRecord[] = counterRecords.map((c: any) => {
              const profileObj = Array.isArray(c.profiles) ? c.profiles[0] : c.profiles;
              return {
                ...c,
                author: profileObj
                  ? {
                      display_name: profileObj.display_name || "Thành viên cộng đồng",
                      avatar_url: profileObj.avatar_url || "",
                      custom_avatar_url: profileObj.custom_avatar_url || null,
                    }
                  : null,
              };
            });
            setCounters(enrichedCounters);
          }
        } else {
          setCounters([]);
        }
      } else {
        setCounters([]);
      }
    } catch (err) {
      console.error("Lỗi khi auto-search counters:", err);
      setCounters([]);
    } finally {
      setIsLoadingCounters(false);
    }
  }, [enemyTeam, isReadyToSearch, requiredEnemyCount]);

  useEffect(() => {
    fetchCounters(false);
  }, [fetchCounters]);

  // Hủy chế độ sửa bài giải mã và xóa query ?edit khỏi URL
  const handleCancelEdit = useCallback(() => {
    loadedEditIdRef.current = null;
    setEditingCounter(null);
    onEditingStateChange?.(false);
    setStrategyNote("");
    setShowNote(false);
    setSelectedTags([]);
    router.replace("/", { scroll: false });
  }, [onEditingStateChange, router]);

  // Tải ngược dữ liệu bài giải mã khi URL có ?edit=<counterId>
  useEffect(() => {
    if (!editCounterId) {
      loadedEditIdRef.current = null;
      if (editingCounter) {
        setEditingCounter(null);
        onEditingStateChange?.(false);
      }
      return;
    }

    if (isAuthLoading) return;
    if (loadedEditIdRef.current === editCounterId) return;

    if (!isSupabaseConfigured) {
      loadedEditIdRef.current = editCounterId;
      return;
    }

    if (!user) {
      loadedEditIdRef.current = editCounterId;
      setSaveStatus({
        type: "warning",
        message: isVi
          ? "Vui lòng đăng nhập tài khoản tác giả để chỉnh sửa bài giải mã!"
          : "Please sign in to edit your counter solution!",
      });
      router.replace("/", { scroll: false });
      return;
    }

    let cancelled = false;
    loadedEditIdRef.current = editCounterId;
    setIsLoadingEdit(true);

    (async () => {
      try {
        const { data: counterRow, error: counterErr } = await supabase
          .from("counters")
          .select("id, matchup_id, author_id, note, tags, votes, matchups(id, mode)")
          .eq("id", editCounterId)
          .maybeSingle();

        if (cancelled) return;

        if (counterErr || !counterRow) {
          setSaveStatus({
            type: "error",
            message: isVi
              ? "Không tìm thấy bài giải mã cần chỉnh sửa!"
              : "Counter solution not found!",
          });
          loadedEditIdRef.current = null;
          router.replace("/", { scroll: false });
          return;
        }

        const isAllowed =
          counterRow.author_id === user.id || userRole === "admin";
        if (!isAllowed) {
          setSaveStatus({
            type: "error",
            message: isVi
              ? "Bạn chỉ có thể chỉnh sửa bài giải mã do chính bạn đăng!"
              : "You can only edit counter solutions authored by you!",
          });
          loadedEditIdRef.current = null;
          router.replace("/", { scroll: false });
          return;
        }

        const parentIds = [counterRow.matchup_id, counterRow.id].filter(Boolean);
        const { data: memberRows } = await supabase
          .from("team_members")
          .select("*")
          .in("parent_id", parentIds)
          .order("slot_index", { ascending: true });

        if (cancelled) return;

        const allMembers = (memberRows as TeamMemberRecord[]) || [];
        const defMembers = allMembers.filter(
          (m) => m.parent_id === counterRow.matchup_id && m.team_type === "defense"
        );
        const offMembers = allMembers.filter(
          (m) => m.parent_id === counterRow.id && m.team_type === "offense"
        );

        // Tra cứu thông tin tướng sống từ master_characters (hỗ trợ cả tướng mới thêm ngoài 210 tướng tĩnh)
        const baseLiveMap = await getMasterCharactersMap();
        const liveMap: Record<string, Character> = { ...baseLiveMap };
        const missingNames = allMembers
          .map((m) => m.character_name)
          .filter((n) => n && !liveMap[n.trim().toLowerCase()]);

        if (missingNames.length > 0) {
          const { data: dbChars } = await supabase
            .from("master_characters")
            .select("id, name, element, role, avatar_url, rarity")
            .in("name", missingNames);
          (dbChars || []).forEach((dc: any) => {
            if (!dc?.name) return;
            const elRaw = String(dc.element || "").toLowerCase().trim();
            const safeEl =
              elRaw === "water" || elRaw === "thủy"
                ? "Water"
                : elRaw === "nature" || elRaw === "wind" || elRaw === "earth" || elRaw === "mộc"
                ? "Nature"
                : elRaw === "light" || elRaw === "quang"
                ? "Light"
                : elRaw === "dark" || elRaw === "ám"
                ? "Dark"
                : "Flame";
            const safeRarity = [3, 4, 5].includes(Number(dc.rarity)) ? Number(dc.rarity) : 5;
            liveMap[dc.name.trim().toLowerCase()] = {
              id: dc.id,
              name: dc.name,
              element: safeEl,
              role: (dc.role || "Warrior") as Character["role"],
              rarity: safeRarity,
              stars: safeRarity,
              avatarUrl: dc.avatar_url || "",
            };
          });
        }

        const resolveChar = (name: string): Character | null =>
          resolveLiveCharacter(name, liveMap);

        const matchupRel = Array.isArray(counterRow.matchups)
          ? counterRow.matchups[0]
          : counterRow.matchups;
        const targetMode: "gvg" | "arena" =
          matchupRel?.mode === "arena" ||
          defMembers.length > 3 ||
          offMembers.length > 3
            ? "arena"
            : "gvg";
        const slotLimit = targetMode === "gvg" ? 3 : 4;

        const reconstructedDef = reconstructTeamFromMembers(defMembers);
        const defSlots: (EquippedCharacter | null)[] = Array.from(
          { length: slotLimit },
          (_, idx) => {
            const item = reconstructedDef[idx];
            if (!item) return null;
            const base = resolveChar(item.name);
            if (!base) return null;
            return { ...base, bond: null, gears: [] };
          }
        );

        const reconstructedOff = reconstructTeamFromMembers(offMembers);
        const offSlots: (EquippedCharacter | null)[] = Array.from(
          { length: slotLimit },
          (_, idx) => {
            const item = reconstructedOff[idx];
            if (!item) return null;
            const base = resolveChar(item.name);
            if (!base) return null;
            return {
              ...base,
              bond: item.bond || null,
              gears: item.gears || [],
            };
          }
        );

        onLoadEditMatchup?.(defSlots, offSlots, targetMode);
        setSelectedTags(Array.isArray(counterRow.tags) ? counterRow.tags : []);
        const noteVal = counterRow.note || "";
        setStrategyNote(noteVal);
        setShowNote(Boolean(noteVal.trim()));
        setEditingCounter({
          id: counterRow.id,
          matchupId: counterRow.matchup_id,
          authorId: counterRow.author_id || null,
          votes: counterRow.votes || 0,
        });
        onEditingStateChange?.(true);
      } catch (err: any) {
        console.error("Lỗi khi nạp bài giải mã để sửa:", err);
        setSaveStatus({
          type: "error",
          message:
            err?.message ||
            (isVi
              ? "Không thể tải dữ liệu bài giải mã!"
              : "Failed to load counter solution!"),
        });
        loadedEditIdRef.current = null;
        router.replace("/", { scroll: false });
      } finally {
        if (!cancelled) setIsLoadingEdit(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    editCounterId,
    isAuthLoading,
    currentUserId,
    userRole,
    isVi,
    onEditingStateChange,
    onLoadEditMatchup,
    router,
  ]);

  const handleCancelChallenge = useCallback(() => {
    if (activeChallenge?.id) {
      dismissedChallengeIdsRef.current.add(activeChallenge.id);
    }
    if (challengeId) {
      dismissedChallengeIdsRef.current.add(challengeId);
    }
    challengeLoadSeqRef.current += 1;
    loadedChallengeIdRef.current = null;
    setIsLoadingChallenge(false);
    setActiveChallenge(null);
    onSolvingChallengeStateChange?.(false);
    setStrategyNote("");
    setShowNote(false);
    setSelectedTags([]);
    router.replace("/", { scroll: false });
  }, [activeChallenge?.id, challengeId, onSolvingChallengeStateChange, router]);

  // Nạp Thử Thách để phá giải khi URL có ?challenge=<id>
  useEffect(() => {
    if (!challengeId || editCounterId) {
      challengeLoadSeqRef.current += 1;
      loadedChallengeIdRef.current = null;
      setIsLoadingChallenge(false);
      setActiveChallenge((prev) => {
        if (prev) onSolvingChallengeStateChange?.(false);
        return null;
      });
      return;
    }

    if (dismissedChallengeIdsRef.current.has(challengeId)) {
      setIsLoadingChallenge(false);
      return;
    }

    if (loadedChallengeIdRef.current === challengeId) {
      setIsLoadingChallenge(false);
      return;
    }
    if (!isSupabaseConfigured) {
      loadedChallengeIdRef.current = challengeId;
      setIsLoadingChallenge(false);
      return;
    }

    const loadSeq = ++challengeLoadSeqRef.current;
    loadedChallengeIdRef.current = challengeId;
    setIsLoadingChallenge(true);

    (async () => {
      try {
        const [{ data: challengeRow, error: challengeErr }, config] = await Promise.all([
          supabase
            .from("challenges")
            .select("id, matchup_id, author_id, note, status, matchups(id, mode)")
            .eq("id", challengeId)
            .maybeSingle(),
          fetchChallengeConfig().catch(() => DEFAULT_CHALLENGE_CONFIG),
        ]);

        if (loadSeq !== challengeLoadSeqRef.current) return;

        if (challengeErr || !challengeRow || challengeRow.status !== "open") {
          setSaveStatus({
            type: "warning",
            message: isVi
              ? "Thử thách này không tồn tại hoặc đã có người phá giải!"
              : "This challenge does not exist or has already been solved!",
          });
          setTimeout(() => setSaveStatus({ type: "idle", message: "" }), 4500);
          dismissedChallengeIdsRef.current.add(challengeId);
          loadedChallengeIdRef.current = null;
          setActiveChallenge(null);
          onSolvingChallengeStateChange?.(false);
          router.replace("/", { scroll: false });
          return;
        }

        const [
          { data: defRows },
          { data: authorProfile },
          { count: boostsCount },
        ] = await Promise.all([
          supabase
            .from("team_members")
            .select("*")
            .eq("parent_id", challengeRow.matchup_id)
            .eq("team_type", "defense")
            .order("slot_index", { ascending: true }),
          supabase
            .from("profiles")
            .select("id, display_name, ingame_name")
            .eq("id", challengeRow.author_id)
            .maybeSingle(),
          supabase
            .from("challenge_boosts")
            .select("user_id", { count: "exact", head: true })
            .eq("challenge_id", challengeRow.id),
        ]);

        if (loadSeq !== challengeLoadSeqRef.current) return;

        const defMembers = (defRows as TeamMemberRecord[]) || [];
        const baseLiveMap = await getMasterCharactersMap();
        const liveMap: Record<string, Character> = { ...baseLiveMap };
        const missingNames = defMembers
          .map((m) => m.character_name)
          .filter((n) => n && !liveMap[n.trim().toLowerCase()]);

        if (missingNames.length > 0) {
          const { data: dbChars } = await supabase
            .from("master_characters")
            .select("id, name, element, role, avatar_url, rarity")
            .in("name", missingNames);
          (dbChars || []).forEach((row: any) => {
            if (!row?.name) return;
            const elRaw = String(row.element || "").toLowerCase().trim();
            const safeEl =
              elRaw === "water" || elRaw === "thủy"
                ? "Water"
                : elRaw === "nature" || elRaw === "wind" || elRaw === "earth" || elRaw === "mộc"
                ? "Nature"
                : elRaw === "light" || elRaw === "quang"
                ? "Light"
                : elRaw === "dark" || elRaw === "ám"
                ? "Dark"
                : "Flame";
            const safeRarity = [3, 4, 5].includes(Number(row.rarity)) ? Number(row.rarity) : 5;
            liveMap[row.name.trim().toLowerCase()] = {
              id: row.id,
              name: row.name,
              element: safeEl,
              role: (row.role || "Warrior") as Character["role"],
              rarity: safeRarity,
              stars: safeRarity,
              avatarUrl: row.avatar_url || "",
            };
          });
        }

        if (loadSeq !== challengeLoadSeqRef.current) return;

        const resolveChar = (name: string): Character | null =>
          resolveLiveCharacter(name, liveMap);

        const matchupRel = Array.isArray(challengeRow.matchups)
          ? challengeRow.matchups[0]
          : challengeRow.matchups;
        const targetMode: "gvg" | "arena" =
          matchupRel?.mode === "arena" || defMembers.length > 3 ? "arena" : "gvg";
        const slotLimit = targetMode === "gvg" ? 3 : 4;

        const reconstructedDef = reconstructTeamFromMembers(defMembers);
        const defSlots: (EquippedCharacter | null)[] = Array.from(
          { length: slotLimit },
          (_, idx) => {
            const item = reconstructedDef[idx];
            if (!item) return null;
            const base = resolveChar(item.name);
            if (!base) return null;
            return {
              ...base,
              bond: item.bond || null,
              gears: item.gears || [],
            };
          }
        );

        const totalNeeds = 1 + (boostsCount ?? 0);
        const x3Threshold = Number(config?.x3_boost_threshold || 3);
        const multiplier: 2 | 3 = totalNeeds >= x3Threshold ? 3 : 2;
        const authorName = authorProfile
          ? getPublicDisplayName(authorProfile)
          : isVi
          ? "Ẩn danh"
          : "Anonymous";

        onLoadChallengeMatchup?.(defSlots, targetMode);
        setActiveChallenge({
          id: challengeRow.id,
          matchupId: challengeRow.matchup_id,
          authorId: challengeRow.author_id,
          authorName,
          note: challengeRow.note || "",
          mode: targetMode,
          totalNeeds,
          x3Threshold,
          multiplier,
        });
        onSolvingChallengeStateChange?.(true);
      } catch (err: any) {
        console.error("Lỗi khi tải Thử Thách:", err);
        setSaveStatus({
          type: "error",
          message:
            err?.message ||
            (isVi ? "Không thể tải thông tin Thử Thách!" : "Failed to load Challenge!"),
        });
        dismissedChallengeIdsRef.current.add(challengeId);
        loadedChallengeIdRef.current = null;
        setActiveChallenge(null);
        onSolvingChallengeStateChange?.(false);
        router.replace("/", { scroll: false });
      } finally {
        if (loadSeq === challengeLoadSeqRef.current) {
          setIsLoadingChallenge(false);
        }
      }
    })();
  }, [
    challengeId,
    editCounterId,
    isVi,
    onLoadChallengeMatchup,
    onSolvingChallengeStateChange,
    router,
  ]);

  const handleCopyStrategy = () => {
    const emptyStr = isVi ? "[Trống]" : "[Empty]";
    const enemyNames = enemyTeam.map((c) => c?.name || emptyStr).join(", ");
    const allyNames = allyTeam.map((c) => c?.name || emptyStr).join(", ");
    const noteText =
      showNote && strategyNote.trim()
        ? `\n📝 ${isVi ? "Ghi chú" : "Note"}: ${strategyNote}`
        : "";
    const content = isVi
      ? `【ARK RE:CODE - CHIẾN THUẬT ${mode.toUpperCase()}】\n⚔️ Phòng thủ: ${enemyNames}\n🛡️ Tấn công: ${allyNames}${noteText}\n🔗 Phân tích tại Ark Re:Code Web Hub`
      : `【ARK RE:CODE - ${mode.toUpperCase()} STRATEGY】\n⚔️ Defense: ${enemyNames}\n🛡️ Offense: ${allyNames}${noteText}\n🔗 Analyzed on Ark Re:Code Web Hub`;

    navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Logic lưu và chia sẻ chiến thuật lên Supabase (Đã fix lỗi trùng key 23505)
  const handleSaveStrategy = async () => {
    const defenseTeamData = enemyTeam
      .slice(0, requiredEnemyCount)
      .map((c) =>
        c
          ? {
              name: c.name,
              bond: c.bond || null,
              gears: c.gears || [],
            }
          : ""
      );

    const counterTeamData = allyTeam
      .slice(0, requiredEnemyCount)
      .map((c) =>
        c
          ? {
              name: c.name,
              bond: c.bond || null,
              gears: c.gears || [],
            }
          : ""
      );

    const defenseNames = enemyTeam
      .slice(0, requiredEnemyCount)
      .map((c) => c?.name || "");
    const counterNames = allyTeam
      .slice(0, requiredEnemyCount)
      .map((c) => c?.name || "");

    const currentEnemyCount = defenseNames.filter((n) => n.trim() !== "").length;
    const currentAllyCount = counterNames.filter((n) => n.trim() !== "").length;

    if (!user) {
      setSaveStatus({
        type: "warning",
        message: isVi
          ? "Bạn cần đăng nhập Google để đóng góp đội hình!"
          : "Please sign in with Google to submit a strategy!",
      });
      setTimeout(() => setSaveStatus({ type: "idle", message: "" }), 3500);
      return;
    }

    if (!canSaveOrUpdate) {
      setSaveStatus({
        type: "warning",
        message: isEditing
          ? isVi
            ? "Bạn không có quyền cập nhật bài giải mã này!"
            : "You do not have permission to update this solution!"
          : t(
              "role_gate_save_locked",
              "Chỉ thành viên Contributor trở lên mới được đóng góp chiến thuật mới."
            ),
      });
      setTimeout(() => setSaveStatus({ type: "idle", message: "" }), 4000);
      return;
    }

    if (!isEditing && currentEnemyCount < requiredEnemyCount) {
      setSaveStatus({
        type: "warning",
        message: isVi
          ? `Vui lòng chọn đủ ${requiredEnemyCount} tướng phòng thủ trước khi lưu!`
          : `Please select all ${requiredEnemyCount} defense heroes before saving!`,
      });
      setTimeout(() => setSaveStatus({ type: "idle", message: "" }), 3500);
      return;
    }

    if (currentAllyCount === 0) {
      setSaveStatus({
        type: "warning",
        message: isVi
          ? "Vui lòng chọn ít nhất 1 tướng tấn công để lưu chiến thuật!"
          : "Please select at least 1 offense hero to save this strategy!",
      });
      setTimeout(() => setSaveStatus({ type: "idle", message: "" }), 3500);
      return;
    }

    // Kiểm tra trùng lặp nhanh trong danh sách giải pháp đã tải của trận này (bỏ qua chính bài đang sửa)
    const currentAllyHash = generateMatchupHash(counterTeamData);
    const duplicateLocal = counters.find(
      (c) =>
        (!editingCounter || c.id !== editingCounter.id) &&
        generateMatchupHash(c.counter_team) === currentAllyHash
    );
    if (duplicateLocal) {
      setSaveStatus({
        type: "warning",
        message: isVi
          ? "Đội hình giải mã này đã tồn tại trên hệ thống!"
          : "This counter formation already exists!",
      });
      setTimeout(() => setSaveStatus({ type: "idle", message: "" }), 4000);
      return;
    }

    if (!isSupabaseConfigured) {
      setSaveStatus({
        type: "error",
        message: isVi
          ? "Chưa cấu hình Supabase! Vui lòng điền URL và Anon Key vào file .env.local theo hướng dẫn."
          : "Supabase is not configured! Check your .env.local keys.",
      });
      setTimeout(() => setSaveStatus({ type: "idle", message: "" }), 5000);
      return;
    }

    setIsSaving(true);
    setSaveStatus({ type: "idle", message: "" });

    try {
      const safeNote = showNote ? sanitizeTextInput(strategyNote, 1000) : "";

      // LUỒNG CẬP NHẬT BÀI GIẢI MÃ HIỆN CÓ (GIỮ NGUYÊN ID, VOTES & ĐIỂM CỐNG HIẾN)
      if (editingCounter) {
        // Kiểm tra trùng với các bài khác cùng matchup trên DB (loại trừ chính editingCounter.id)
        const { data: otherCounters } = await supabase
          .from("counters")
          .select("id")
          .eq("matchup_id", editingCounter.matchupId)
          .neq("id", editingCounter.id);

        if (otherCounters && otherCounters.length > 0) {
          const otherIds = otherCounters.map((c) => c.id);
          const { data: otherMembers } = await supabase
            .from("team_members")
            .select("parent_id, character_name")
            .in("parent_id", otherIds)
            .eq("team_type", "offense");

          if (otherMembers && otherMembers.length > 0) {
            const grouped = new Map<string, string[]>();
            otherMembers.forEach((m) => {
              const list = grouped.get(m.parent_id) || [];
              list.push(m.character_name);
              grouped.set(m.parent_id, list);
            });
            for (const [_, chars] of grouped.entries()) {
              if (generateMatchupHash(chars) === currentAllyHash) {
                setIsSaving(false);
                setSaveStatus({
                  type: "warning",
                  message: isVi
                    ? "Đội hình giải mã này đã trùng với một bài khác của trận đấu!"
                    : "This counter formation already matches another solution!",
                });
                setTimeout(() => setSaveStatus({ type: "idle", message: "" }), 4000);
                return;
              }
            }
          }
        }

        // 1. UPDATE trực tiếp bảng counters (TUYỆT ĐỐI KHÔNG xóa/tạo lại để bảo toàn votes & điểm)
        let updateQuery = supabase
          .from("counters")
          .update({
            note: safeNote,
            tags: selectedTags,
          })
          .eq("id", editingCounter.id);

        if (userRole !== "admin") {
          updateQuery = updateQuery.eq("author_id", user.id);
        }

        const { data: updatedRow, error: updateCounterErr } = await updateQuery
          .select("id")
          .maybeSingle();

        if (updateCounterErr) throw updateCounterErr;
        if (!updatedRow) {
          throw new Error(
            isVi
              ? "Không thể cập nhật bài giải mã. Vui lòng kiểm tra quyền sở hữu hoặc RLS!"
              : "Could not update counter solution. Please check ownership or RLS!"
          );
        }

        // 2. Làm mới danh sách phe công trong team_members cho đúng counter_id này
        const { error: delMembersErr } = await supabase
          .from("team_members")
          .delete()
          .eq("parent_id", editingCounter.id)
          .eq("team_type", "offense");

        if (delMembersErr) throw delMembersErr;

        const updatedOffenseMembers: TeamMemberRecord[] = [];
        counterTeamData.forEach((slotChar, idx) => {
          if (slotChar && typeof slotChar === "object") {
            updatedOffenseMembers.push({
              parent_id: editingCounter.id,
              team_type: "offense",
              slot_index: idx + 1,
              character_name: slotChar.name,
              bond_id: slotChar.bond || null,
              gears: slotChar.gears || [],
            });
          }
        });

        if (updatedOffenseMembers.length > 0) {
          const { error: insMembersErr } = await supabase
            .from("team_members")
            .insert(updatedOffenseMembers);
          if (insMembersErr) throw insMembersErr;
        }

        // 3. Thoát chế độ sửa, xóa ?edit và nạp lại danh sách giải pháp ngay lập tức
        loadedEditIdRef.current = null;
        setEditingCounter(null);
        onEditingStateChange?.(false);
        setStrategyNote("");
        setShowNote(false);
        setSelectedTags([]);
        router.replace("/", { scroll: false });

        setSaveStatus({
          type: "success",
          message: isVi
            ? "Đã cập nhật bài giải mã thành công (giữ nguyên toàn bộ lượt thích & điểm)!"
            : "Solution updated successfully (all votes & points preserved)!",
        });
        setTimeout(() => setSaveStatus({ type: "idle", message: "" }), 4000);

        window.dispatchEvent(new CustomEvent("ark-meta-updated"));
        await fetchCounters(true);
        return;
      }

      let matchupId: string | null = activeChallenge?.matchupId || null;
      const matchupHash = generateMatchupHash(defenseTeamData);

      // 1. Kiểm tra xem đội hình phòng thủ này đã tồn tại chưa qua matchup_hash
      if (!matchupId) {
        const { data: existingByHash } = await supabase
          .from("matchups")
          .select("id")
          .eq("matchup_hash", matchupHash)
          .maybeSingle();

        if (existingByHash?.id) {
          matchupId = existingByHash.id;
        }
      }

      // 1b. Nếu đội hình thủ đã có, kiểm tra xem giải pháp công này đã tồn tại trong DB chưa
      if (matchupId) {
        const { data: dbCounters } = await supabase
          .from("counters")
          .select("id")
          .eq("matchup_id", matchupId);

        if (dbCounters && dbCounters.length > 0) {
          const cIds = dbCounters.map((c) => c.id);
          const { data: dbMembers } = await supabase
            .from("team_members")
            .select("parent_id, character_name")
            .in("parent_id", cIds)
            .eq("team_type", "offense");

          if (dbMembers && dbMembers.length > 0) {
            const grouped = new Map<string, string[]>();
            dbMembers.forEach((m) => {
              const list = grouped.get(m.parent_id) || [];
              list.push(m.character_name);
              grouped.set(m.parent_id, list);
            });

            for (const [_, chars] of grouped.entries()) {
              if (generateMatchupHash(chars) === currentAllyHash) {
                setIsSaving(false);
                setSaveStatus({
                  type: "warning",
                  message: "Đội hình giải mã này đã tồn tại trên hệ thống!",
                });
                setTimeout(
                  () => setSaveStatus({ type: "idle", message: "" }),
                  4000
                );
                return;
              }
            }
          }
        }
      }

      // Nếu CHƯA TỒN TẠI: Mới tiến hành insert vào matchups (Schema quan hệ mới)
      // Lưu ý: tags chỉ gắn với giải pháp công trong counters, không lưu vào matchups
      if (!matchupId) {
        const { data: newMatchup, error: insertMatchupError } = await supabase
          .from("matchups")
          .insert([
            {
              matchup_hash: matchupHash,
              mode: mode,
              season_id: "S1",
              author_id: user.id,
            },
          ])
          .select("id")
          .single();

        if (insertMatchupError) {
          // Bắt trường hợp vi phạm unique constraint (23505) do race condition
          if (
            insertMatchupError.code === "23505" ||
            insertMatchupError.message?.includes("duplicate")
          ) {
            const { data: retryMatchup } = await supabase
              .from("matchups")
              .select("id")
              .eq("matchup_hash", matchupHash)
              .maybeSingle();

            if (retryMatchup?.id) {
              matchupId = retryMatchup.id;
            } else {
              throw insertMatchupError;
            }
          } else {
            throw insertMatchupError;
          }
        } else {
          matchupId = newMatchup.id;

          // Insert từng tướng phòng thủ vào bảng quan hệ team_members
          const defenseMembers: TeamMemberRecord[] = [];
          defenseTeamData.forEach((slotChar, idx) => {
            if (slotChar && typeof slotChar === "object") {
              defenseMembers.push({
                parent_id: matchupId!,
                team_type: "defense",
                slot_index: idx + 1,
                character_name: slotChar.name,
                bond_id: slotChar.bond || null,
                gears: slotChar.gears || [],
              });
            }
          });

          if (defenseMembers.length > 0) {
            const { error: defMemberErr } = await supabase
              .from("team_members")
              .insert(defenseMembers);

            if (defMemberErr) {
              console.warn("Lỗi khi insert defense team_members:", defMemberErr);
            }
          }
        }
      }

      // 2. Trực tiếp insert đáp án vào bảng counters với matchupId thu được
      const { data: newCounter, error: insertCounterError } = await supabase
        .from("counters")
        .insert([
          {
            matchup_id: matchupId,
            author_id: user.id,
            note: safeNote,
            votes: 0,
            wins: 0,
            losses: 0,
            tags: selectedTags,
          },
        ])
        .select("id")
        .single();

      if (insertCounterError) {
        throw insertCounterError;
      }

      // Insert từng tướng tấn công vào bảng quan hệ team_members với parent_id = newCounter.id
      const offenseMembers: TeamMemberRecord[] = [];
      counterTeamData.forEach((slotChar, idx) => {
        if (slotChar && typeof slotChar === "object") {
          offenseMembers.push({
            parent_id: newCounter.id,
            team_type: "offense",
            slot_index: idx + 1,
            character_name: slotChar.name,
            bond_id: slotChar.bond || null,
            gears: slotChar.gears || [],
          });
        }
      });

      if (offenseMembers.length > 0) {
        const { error: offMemberErr } = await supabase
          .from("team_members")
          .insert(offenseMembers);

        if (offMemberErr) {
          console.warn("Lỗi khi insert offense team_members:", offMemberErr);
        }
      }

      setStrategyNote("");
      setShowNote(false);
      setSelectedTags([]);

      // 3. Nếu đang phá giải Thử Thách -> gọi RPC resolve_challenge
      if (activeChallenge) {
        const { data: resolveRes, error: resolveErr } = await supabase.rpc(
          "resolve_challenge",
          {
            p_challenge_id: activeChallenge.id,
            p_counter_id: newCounter.id,
          }
        );

        dismissedChallengeIdsRef.current.add(activeChallenge.id);
        challengeLoadSeqRef.current += 1;
        loadedChallengeIdRef.current = null;
        setIsLoadingChallenge(false);
        setActiveChallenge(null);
        onSolvingChallengeStateChange?.(false);
        window.dispatchEvent(new CustomEvent("ark-challenges-updated"));
        router.replace("/", { scroll: false });

        if (resolveErr) {
          console.error("Lỗi resolve_challenge:", resolveErr);
          setSaveStatus({
            type: "warning",
            message: isVi
              ? "Đã lưu bài viết nhưng chưa chốt được trạng thái Thử Thách!"
              : "Solution saved, but failed to finalize Challenge status!",
          });
        } else if (resolveRes && resolveRes.resolved) {
          if (resolveRes.self_solve) {
            setSaveStatus({
              type: "success",
              message: isVi
                ? "Đã lưu giải pháp cho thử thách của chính bạn (+20đ bài viết cơ bản, không nhân hệ số)."
                : "Saved solution for your own challenge (+20 base pts, no multiplier).",
            });
          } else {
            const mult = resolveRes.multiplier === 3 ? 3 : 2;
            const bonusTotal = mult * 20;
            setSaveStatus({
              type: "success",
              message: isVi
                ? `Phá giải Thử Thách thành công! Bạn nhận thưởng x${mult} (+${bonusTotal}đ)!`
                : `Challenge solved! You earned x${mult} reward (+${bonusTotal} pts)!`,
            });
          }
        } else {
          setSaveStatus({
            type: "warning",
            message: isVi
              ? "Thử thách đã có người khác phá giải trước đó — Bài viết của bạn vẫn được lưu (+20đ)."
              : "This challenge was already solved — Your solution was still saved (+20 pts).",
          });
        }

        setTimeout(() => setSaveStatus({ type: "idle", message: "" }), 5000);
        window.dispatchEvent(new CustomEvent("ark-meta-updated"));
        await fetchCounters(true);
        return;
      }

      setSaveStatus({
        type: "success",
        message: isVi
          ? "Đã lưu và chia sẻ chiến thuật lên cộng đồng thành công!"
          : "Strategy saved and shared with the community!",
      });
      setTimeout(() => setSaveStatus({ type: "idle", message: "" }), 3500);

      // Kích hoạt tải lại danh sách giải pháp ngay lập tức (bỏ qua cache hash cũ) & làm mới Meta cache
      window.dispatchEvent(new CustomEvent("ark-meta-updated"));
      await fetchCounters(true);
    } catch (err: any) {
      console.error("Lỗi khi lưu chiến thuật:", err);
      setSaveStatus({
        type: "error",
        message:
          err?.message ||
          (isVi ? "Không thể lưu chiến thuật. Vui lòng thử lại!" : "Failed to save strategy. Please try again!"),
      });
      setTimeout(() => setSaveStatus({ type: "idle", message: "" }), 4000);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      {/* Thanh nhắc 1 dòng gọn khi có Thử Thách đang chờ phá giải */}
      {openChallengesCount > 0 && !isDefenseLocked && (
        <Link
          href="/challenges"
          className="mb-2.5 flex items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/15 px-3 py-1.5 text-xs transition-colors"
        >
          <span className="flex items-center gap-1.5 font-semibold text-amber-800 dark:text-amber-200 min-w-0 truncate">
            <Flame className="h-3.5 w-3.5 text-amber-500 shrink-0" />
            <span className="truncate">
              {isVi
                ? `Có ${openChallengesCount} Thử Thách đang chờ phá giải (Thưởng x2–x3)`
                : `${openChallengesCount} open Challenges awaiting solvers (x2–x3 Reward)`}
            </span>
          </span>
          <span className="inline-flex items-center gap-1 font-bold text-amber-700 dark:text-amber-300 shrink-0 whitespace-nowrap">
            <span>{isVi ? "Xem ngay" : "View"}</span>
            <ArrowRight className="h-3 w-3 shrink-0" />
          </span>
        </Link>
      )}

      {/* Bàn Chiến Thuật container (Liền mạch trên Mobile, giữ nguyên khung thẻ Desktop) */}
      <div
        id="tactical-board-top"
        className={`w-full md:rounded-xl md:border md:border-slate-200 md:dark:border-slate-800 bg-transparent md:bg-white md:dark:bg-slate-950 scroll-mt-20 transition-all ${
          isGvg ? "px-0 py-1 md:p-4" : "px-0 py-1 md:p-4"
        }`}
      >
        {showPostChallengeHint && !isReadyToSearch && !isDefenseLocked && (
          <div className="mb-2.5 flex items-center gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-800 dark:text-amber-200">
            <Flame className="h-3.5 w-3.5 text-amber-500 shrink-0" />
            <span>
              {isVi
                ? `Hãy xếp đủ ${requiredEnemyCount} tướng vào Đội Phòng Thủ bên dưới, sau đó bấm nút Đăng Thử Thách ở khung giải mã!`
                : `Place ${requiredEnemyCount} heroes in the Defense Team below, then click Post Challenge in the solutions panel!`}
            </span>
          </div>
        )}
        {/* Banner trạng thái đang nạp hoặc đang phá giải Thử Thách */}
        {isLoadingChallenge && (
          <div className="mb-2.5 flex items-center gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-800 dark:text-amber-200">
            <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
            <span>
              {isVi
                ? "Đang nạp đội hình Thử Thách để phá giải..."
                : "Loading Challenge defense formation..."}
            </span>
          </div>
        )}

        {activeChallenge && !isLoadingChallenge && (
          <div className="mb-2.5 flex flex-col gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 dark:bg-amber-950/35 px-3 py-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                <span className="inline-flex items-center gap-1 font-bold text-amber-800 dark:text-amber-200">
                  <Flame className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                  <span>
                    {isVi ? "Đang phá giải Thử Thách" : "Solving Challenge"}
                  </span>
                </span>
                <span
                  className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-black border ${
                    activeChallenge.multiplier === 3
                      ? "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30"
                      : "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30"
                  }`}
                >
                  {activeChallenge.multiplier === 3 ? "x3 (+60đ)" : "x2 (+40đ)"}
                </span>
                <span className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                  {isVi ? "Đăng bởi" : "By"}{" "}
                  <strong className="font-bold text-slate-900 dark:text-white">
                    {activeChallenge.authorName}
                  </strong>
                </span>
              </div>

              <button
                type="button"
                onClick={handleCancelChallenge}
                className="min-h-[28px] inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-white dark:bg-slate-900 hover:bg-amber-500 hover:text-white px-2.5 py-1 text-[11px] font-bold text-amber-700 dark:text-amber-300 transition shrink-0 whitespace-nowrap"
              >
                <X className="h-3 w-3 shrink-0" />
                <span>{isVi ? "Hủy phá giải" : "Cancel"}</span>
              </button>
            </div>

            {activeChallenge.note && (
              <p className="text-[11px] leading-relaxed text-slate-700 dark:text-slate-300 bg-white/70 dark:bg-slate-900/60 rounded border border-amber-500/20 px-2.5 py-1.5">
                {activeChallenge.note}
              </p>
            )}

            {Boolean(currentUserId && activeChallenge.authorId === currentUserId) && (
              <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                {isVi
                  ? "Lưu ý: Đây là thử thách do chính bạn đăng — khi tự phá giải chỉ nhận +20đ bài viết cơ bản (không nhân hệ số)."
                  : "Note: This is your own challenge — solving it earns only the +20 base solution points."}
              </p>
            )}
          </div>
        )}

        {/* Banner trạng thái đang nạp hoặc đang chỉnh sửa bài giải mã */}
        {isLoadingEdit && (
          <div className="mb-2.5 flex items-center gap-2 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-700 dark:text-cyan-300">
            <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
            <span>
              {isVi
                ? "Đang tải dữ liệu bài giải mã để chỉnh sửa..."
                : "Loading counter solution for editing..."}
            </span>
          </div>
        )}

        {isEditing && !isLoadingEdit && (
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 dark:bg-amber-950/35 px-3 py-2 text-xs">
            <div className="flex items-center gap-2 text-amber-800 dark:text-amber-200 font-semibold min-w-0">
              <Edit3 className="h-3.5 w-3.5 text-amber-500 shrink-0" />
              <span>
                {isVi
                  ? "Đang chỉnh sửa bài giải mã — Đội hình phòng thủ được khóa để giữ nguyên lượt thích"
                  : "Editing counter solution — Defense team is locked to preserve votes"}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCancelEdit}
              className="min-h-[28px] inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-white dark:bg-slate-900 hover:bg-amber-500 hover:text-white px-2.5 py-1 text-[11px] font-bold text-amber-700 dark:text-amber-300 transition shrink-0 whitespace-nowrap"
            >
              <X className="h-3 w-3 shrink-0" />
              <span>{isVi ? "Hủy sửa" : "Cancel Edit"}</span>
            </button>
          </div>
        )}

        {/* Top Header: Mode Switcher & Controls (Thu gọn menu thao tác trên Mobile) */}
        <div className="flex flex-col gap-2 pb-2.5 sm:pb-3 mb-2.5 border-b border-slate-200 dark:border-slate-800">
          {/* Row 1 on Mobile: 2 cụm đối xứng GVG 3v3 | Arena 4v4  &  Thao tác ▾ */}
          <div className="flex items-center justify-between gap-2 min-w-0">
            {/* Mode Switcher Toggle: GVG vs Arena */}
            <div
              className={`inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shrink-0 ${
                isDefenseLocked ? "opacity-65" : ""
              }`}
            >
              <button
                type="button"
                disabled={isDefenseLocked}
                onClick={() => onModeChange("gvg")}
                className={`min-h-[34px] sm:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-md text-xs font-bold transition-colors whitespace-nowrap shrink-0 disabled:cursor-not-allowed ${
                  isGvg
                    ? "bg-cyan-500 text-white shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
                title={
                  isDefenseLocked
                    ? isVi
                      ? "Không thể đổi chế độ khi đội hình phòng thủ đang khóa"
                      : "Cannot switch mode while defense team is locked"
                    : isVi
                    ? "Chế độ GVG: Tối đa 3 tướng mỗi bên"
                    : "GVG Mode: Up to 3 heroes per side"
                }
              >
                <GuildCrestIcon className="h-4 w-4 shrink-0" />
                <span className="sm:hidden">GVG 3v3</span>
                <span className="hidden sm:inline">GVG (3v3)</span>
              </button>

              <button
                type="button"
                disabled={isDefenseLocked}
                onClick={() => onModeChange("arena")}
                className={`min-h-[34px] sm:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-md text-xs font-bold transition-colors whitespace-nowrap shrink-0 disabled:cursor-not-allowed ${
                  !isGvg
                    ? "bg-purple-600 text-white shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
                title={
                  isDefenseLocked
                    ? isVi
                      ? "Không thể đổi chế độ khi đội hình phòng thủ đang khóa"
                      : "Cannot switch mode while defense team is locked"
                    : isVi
                    ? "Chế độ Arena: Tối đa 4 tướng mỗi bên"
                    : "Arena Mode: Up to 4 heroes per side"
                }
              >
                <ArenaColosseumIcon className="h-4 w-4 shrink-0" />
                <span className="sm:hidden">Arena 4v4</span>
                <span className="hidden sm:inline">Arena (4v4)</span>
              </button>
            </div>

            {/* Mobile Compact Actions Dropdown (< sm): nằm gọn 100% mép phải */}
            <div ref={mobileActionsRef} className="relative flex sm:hidden items-center shrink-0">
              <button
                type="button"
                onClick={() => setMobileActionsOpen((prev) => !prev)}
                className="min-h-[34px] inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 sm:px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 transition whitespace-nowrap shrink-0"
              >
                <MoreHorizontal className="h-3.5 w-3.5 shrink-0" />
                <span>{isVi ? "Thao tác" : "Actions"}</span>
                {mobileActionsOpen ? (
                  <ChevronUp className="h-3 w-3 shrink-0" />
                ) : (
                  <ChevronDown className="h-3 w-3 shrink-0" />
                )}
              </button>

              {mobileActionsOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-44 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl py-1.5 z-40 animate-in fade-in slide-in-from-top-1 duration-150">
                  <button
                    type="button"
                    disabled={isDefenseLocked}
                    onClick={() => {
                      onSwapTeams();
                      setMobileActionsOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <ArrowUpDown className="h-3.5 w-3.5 text-cyan-500 shrink-0" />
                    <span>{isVi ? "Đổi phe" : "Swap teams"}</span>
                  </button>
                  <button
                    type="button"
                    disabled={isDefenseLocked}
                    onClick={() => {
                      onClearEnemy();
                      setMobileActionsOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Trash2 className="h-3.5 w-3.5 shrink-0" />
                    <span>{isVi ? "Xóa Thủ" : "Clear Def"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClearAlly();
                      setMobileActionsOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-cyan-600 dark:text-cyan-400 hover:bg-cyan-50 dark:hover:bg-cyan-950/30"
                  >
                    <Trash2 className="h-3.5 w-3.5 shrink-0" />
                    <span>{isVi ? "Xóa Công" : "Clear Atk"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleCopyStrategy();
                      setMobileActionsOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    {copied ? (
                      <Check className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>{copied ? (isVi ? "Đã chép" : "Copied") : (isVi ? "Sao chép" : "Copy")}</span>
                  </button>
                  <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                  <button
                    type="button"
                    disabled={isDefenseLocked}
                    onClick={() => {
                      setStrategyNote("");
                      setShowNote(false);
                      onClearAll();
                      setMobileActionsOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Trash2 className="h-3.5 w-3.5 shrink-0" />
                    <span>{isVi ? "Làm trống tất cả" : "Reset All"}</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Desktop Hàng nút thao tác 1 & 2 (ẩn trên Mobile < sm để tiết kiệm chiều cao) */}
          <div className="hidden sm:grid sm:grid-cols-3 gap-2 w-full">
            <button
              type="button"
              disabled={isDefenseLocked}
              onClick={onSwapTeams}
              className="min-h-[38px] inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] sm:text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 transition whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed"
              title={isVi ? "Đổi phe Phòng thủ và Tấn công" : "Swap Defense and Offense teams"}
            >
              <ArrowUpDown className="h-3 w-3 text-cyan-500 shrink-0" />
              <span>{isVi ? "Đổi phe" : "Swap"}</span>
            </button>

            <button
              type="button"
              disabled={isDefenseLocked}
              onClick={onClearEnemy}
              className="min-h-[38px] inline-flex items-center justify-center rounded-lg border border-rose-200 bg-rose-50 px-2 py-1.5 text-[11px] sm:text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-400 transition whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed"
              title={isVi ? "Xóa tướng phòng thủ" : "Clear defense heroes"}
            >
              {isVi ? "Xóa Thủ" : "Clear Def"}
            </button>

            <button
              type="button"
              onClick={onClearAlly}
              className="min-h-[38px] inline-flex items-center justify-center rounded-lg border border-cyan-200 bg-cyan-50 px-2 py-1.5 text-[11px] sm:text-xs font-semibold text-cyan-700 hover:bg-cyan-100 dark:border-cyan-900/50 dark:bg-cyan-950/30 dark:text-cyan-400 transition whitespace-nowrap"
              title={isVi ? "Xóa tướng tấn công" : "Clear offense heroes"}
            >
              {isVi ? "Xóa Công" : "Clear Atk"}
            </button>
          </div>

          <div className="hidden sm:grid sm:grid-cols-3 gap-2 w-full">
            <button
              type="button"
              disabled={isDefenseLocked}
              onClick={() => {
                setStrategyNote("");
                setShowNote(false);
                onClearAll();
              }}
              className="min-h-[38px] inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] sm:text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 transition whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed"
              title={isVi ? "Làm trống tất cả ô" : "Clear all slots"}
            >
              <Trash2 className="h-3 w-3 shrink-0" />
              <span>{isVi ? "Làm trống" : "Reset"}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowNote(!showNote)}
              className="min-h-[38px] inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] sm:text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 transition whitespace-nowrap"
            >
              <FileText className="h-3 w-3 text-amber-500 shrink-0" />
              <span>{isVi ? "Ghi chú" : "Note"}</span>
              {showNote ? <ChevronUp className="h-3 w-3 shrink-0" /> : <ChevronDown className="h-3 w-3 shrink-0" />}
            </button>

            <button
              type="button"
              onClick={handleCopyStrategy}
              className="min-h-[38px] inline-flex items-center justify-center gap-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 px-2 py-1.5 text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition whitespace-nowrap"
              title={isVi ? "Sao chép nội dung chiến thuật vào clipboard" : "Copy formation text to clipboard"}
            >
              {copied ? <Check className="h-3 w-3 text-emerald-500 shrink-0" /> : <Copy className="h-3 w-3 shrink-0" />}
              <span>{copied ? (isVi ? "Đã chép" : "Copied") : (isVi ? "Sao chép" : "Copy")}</span>
            </button>
          </div>

          {/* Hàng nút hành động chính: Tính tốc GVG & Lưu Chiến Thuật / Cập Nhật Bài */}
          <div className="grid grid-cols-2 gap-2 w-full">
            <button
              type="button"
              disabled={enemyCount === 0 && allyCount === 0}
              onClick={() => {
                const defNames = enemyTeam
                  .slice(0, requiredEnemyCount)
                  .map((c) => c?.name || "")
                  .filter(Boolean);
                const offNames = allyTeam
                  .slice(0, requiredEnemyCount)
                  .map((c) => c?.name || "")
                  .filter(Boolean);
                const defParam = encodeURIComponent(defNames.join(","));
                const offParam = encodeURIComponent(offNames.join(","));
                const targetUrl = `/gvg?def=${defParam}&off=${offParam}`;
                if (!user) {
                  setGvgLoginPromptUrl(targetUrl);
                  return;
                }
                router.push(targetUrl);
              }}
              className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition select-none whitespace-nowrap border border-amber-300/80 bg-amber-50 hover:bg-amber-100 text-amber-800 dark:border-amber-500/35 dark:bg-amber-500/10 dark:hover:bg-amber-500/20 dark:text-amber-300 active:scale-[0.99] disabled:opacity-45 disabled:cursor-not-allowed"
              title={
                enemyCount === 0 && allyCount === 0
                  ? isVi
                    ? "Chọn ít nhất 1 tướng Thủ hoặc 1 tướng Công để chuyển sang máy tính tốc độ"
                    : "Select at least 1 hero to send to the GVG calculator"
                  : isVi
                  ? "Chuyển đội hình hiện tại sang Máy Tính Tốc Độ GVG để đo tốc độ"
                  : "Send this matchup to the GVG Speed Calculator"
              }
            >
              <SpeedChevronIcon className="h-4 w-4 shrink-0" />
              <span>{t("matchup_calc_gvg", "Tính tốc GVG")}</span>
            </button>

            <button
              type="button"
              disabled={isRoleSyncing || isSaving || isLoadingEdit || isLoadingChallenge || !canSaveOrUpdate}
              onClick={handleSaveStrategy}
              className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition select-none whitespace-nowrap ${
                isRoleSyncing
                  ? "bg-slate-100 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 cursor-wait"
                  : !canSaveOrUpdate
                  ? "bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 opacity-75 cursor-not-allowed"
                  : isEditing
                  ? "bg-emerald-600 hover:bg-emerald-500 active:scale-[0.99] text-white shadow-xs"
                  : isSolvingChallenge
                  ? "bg-amber-600 hover:bg-amber-500 active:scale-[0.99] text-white shadow-xs"
                  : "bg-cyan-500 hover:bg-cyan-600 active:scale-[0.99] text-white"
              } disabled:opacity-60 disabled:cursor-not-allowed`}
              title={
                isRoleSyncing
                  ? isVi
                    ? "Đang đồng bộ quyền tài khoản..."
                    : "Syncing account permissions..."
                  : !user
                  ? isVi
                    ? "Bạn cần đăng nhập Google để đóng góp đội hình"
                    : "Sign in with Google to submit formations"
                  : !canSaveOrUpdate
                  ? t(
                      "role_gate_save_locked",
                      "Chỉ thành viên Contributor trở lên mới được đóng góp chiến thuật mới."
                    )
                  : isEditing
                  ? isVi
                    ? "Cập nhật đội hình công, Bond/Gear, Tag và Ghi chú (giữ nguyên lượt thích)"
                    : "Update offense team, equipment, tags & note (preserves votes)"
                  : isSolvingChallenge
                  ? isVi
                    ? "Lưu đội hình giải mã và hoàn thành Thử Thách để nhận thưởng"
                    : "Save solution and complete the Challenge for bonus rewards"
                  : isVi
                  ? "Lưu và chia sẻ đội hình giải mã này lên cộng đồng"
                  : "Save and share this counter strategy with the community"
              }
            >
              {isRoleSyncing || isSaving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
              ) : !canSaveOrUpdate ? (
                <Lock className="h-3.5 w-3.5 shrink-0" />
              ) : isEditing ? (
                <Edit3 className="h-3.5 w-3.5 shrink-0" />
              ) : isSolvingChallenge ? (
                <Flame className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <CloudUpload className="h-3.5 w-3.5 shrink-0" />
              )}
              <span className="truncate">
                {isRoleSyncing
                  ? isVi
                    ? "Đang đồng bộ..."
                    : "Syncing..."
                  : isSaving
                  ? isEditing
                    ? isVi
                      ? "Đang cập nhật..."
                      : "Updating..."
                    : isVi
                    ? "Đang lưu..."
                    : "Saving..."
                  : isEditing
                  ? isVi
                    ? "Cập Nhật Bài"
                    : "Update Solution"
                  : !user
                  ? isVi
                    ? "Đăng nhập để Lưu"
                    : "Sign in to Save"
                  : !canContribute
                  ? isVi
                    ? "Cần Contributor"
                    : "Contributor Only"
                  : isSolvingChallenge
                  ? isVi
                    ? "Lưu & Phá Giải"
                    : "Save & Solve"
                  : t("matchup_save", "Lưu Chiến Thuật")}
              </span>
            </button>
          </div>
        </div>

        {/* Ghi chú phân quyền Contributor khi tài khoản là Viewer (ẩn khi đang đồng bộ quyền hoặc đang sửa bài hợp lệ) */}
        {!isRoleSyncing && user && !canContribute && !isEditing && (
          <div className="mb-2.5 flex items-center gap-2 rounded-lg bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-300">
            <Lock className="h-3.5 w-3.5 shrink-0 text-amber-500" />
            <span>
              {t(
                "role_gate_save_locked",
                "Chỉ thành viên Contributor trở lên mới được đóng góp chiến thuật mới. Liên hệ Admin Guild để nâng quyền."
              )}
            </span>
          </div>
        )}

        {/* Thông báo trạng thái lưu chiến thuật */}
        {saveStatus.type !== "idle" && (
          <div
            className={`mb-2.5 flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium animate-in fade-in slide-in-from-top-1 duration-150 ${
              saveStatus.type === "success"
                ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800"
                : saveStatus.type === "warning"
                ? "bg-amber-50 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-300 dark:border-amber-800"
                : "bg-rose-50 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300 border border-rose-300 dark:border-rose-800"
            }`}
          >
            <div className="flex items-center gap-2">
              <span>
                {saveStatus.type === "success" && "✅"}
                {saveStatus.type === "warning" && "⚠️"}
                {saveStatus.type === "error" && "❌"}
              </span>
              <span>{saveStatus.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setSaveStatus({ type: "idle", message: "" })}
              className="ml-3 text-current opacity-60 hover:opacity-100 font-bold"
            >
              ×
            </button>
          </div>
        )}

        {/* Hàng nút chọn Tag Chiến Thuật + Nút Ghi chú gọn trên Mobile */}
        {tacticalTags.length > 0 ? (
          <div className="flex flex-wrap items-center justify-between sm:justify-start gap-1.5 py-2 px-0.5 border-t border-slate-200/70 dark:border-slate-800/70">
            <div className="flex items-center justify-between gap-2 w-full sm:w-auto">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1 shrink-0">
                <Tag className="h-3.5 w-3.5 text-cyan-500" />
                <span className="font-semibold">{isVi ? "Tag Chiến Thuật:" : "Tactical Tags:"}</span>
              </span>

              <button
                type="button"
                onClick={() => setShowNote(!showNote)}
                className={`sm:hidden min-h-[28px] inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold transition whitespace-nowrap shrink-0 ${
                  showNote
                    ? "border-amber-400 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300"
                    : "border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                }`}
              >
                <FileText className="h-3 w-3 text-amber-500 shrink-0" />
                <span>{isVi ? "Ghi chú" : "Note"}</span>
                {showNote ? (
                  <ChevronUp className="h-3 w-3 shrink-0" />
                ) : (
                  <ChevronDown className="h-3 w-3 shrink-0" />
                )}
              </button>
            </div>
            <div className="flex flex-nowrap md:flex-wrap items-center gap-1.5 w-full md:w-auto overflow-x-auto no-scrollbar pb-0.5 md:pb-0">
              {tacticalTags.map((tag) => {
                const isSelected = selectedTags.includes(tag.label);
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => toggleTag(tag.label)}
                    style={isSelected ? tag.customActiveStyle : tag.customStyle}
                    className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold border transition-all active:scale-95 select-none ${
                      isSelected
                        ? tag.activeClass
                        : `${tag.bgClass} ${tag.textClass} ${tag.borderClass} hover:opacity-85`
                    }`}
                    title={`Gắn tag: ${tag.label}`}
                  >
                    <span>{tag.label}</span>
                    {isSelected && <span className="text-[10px]">✓</span>}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex sm:hidden items-center justify-end py-1.5 px-0.5 border-t border-slate-200/70 dark:border-slate-800/70">
            <button
              type="button"
              onClick={() => setShowNote(!showNote)}
              className={`min-h-[28px] inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold transition whitespace-nowrap shrink-0 ${
                showNote
                  ? "border-amber-400 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300"
                  : "border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
              }`}
            >
              <FileText className="h-3 w-3 text-amber-500 shrink-0" />
              <span>{isVi ? "Ghi chú" : "Note"}</span>
              {showNote ? (
                <ChevronUp className="h-3 w-3 shrink-0" />
              ) : (
                <ChevronDown className="h-3 w-3 shrink-0" />
              )}
            </button>
          </div>
        )}

        {/* Expandable Strategy Note (Mobile: mở ngay dưới hàng Tag Chiến Thuật / Ghi chú ▾) */}
        {showNote && (
          <div className="md:hidden mt-1 mb-2 animate-in fade-in slide-in-from-top-1 duration-150">
            <textarea
              rows={2}
              value={strategyNote}
              onChange={(e) => setStrategyNote(e.target.value)}
              placeholder={
                isVi
                  ? "Ghi chú chiến thuật (ví dụ: Thứ tự kỹ năng, dồn sát thương mục tiêu chủ lực, lưu ý xếp đội hình)..."
                  : "Strategy note (e.g. skill turn order, speed tuning, priority target)..."
              }
              className="w-full rounded-lg border border-slate-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-500 dark:placeholder-gray-400 p-2.5 text-xs outline-none transition focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 shadow-xs"
            />
          </div>
        )}

        {/* Main Slots Area: 3 Slots (GVG) hoặc 4 Slots (Arena) */}
        <div className="flex flex-col md:flex-row items-center justify-between gap-3 sm:gap-4">
          {/* Left: Slots ĐỘI HÌNH PHÒNG THỦ */}
          <div className="flex-1 w-full flex flex-col items-center sm:items-start">
            <div className="flex items-center gap-1.5 mb-1.5 text-[11px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
              <ShieldStarIcon className="h-4 w-4 shrink-0" />
              <span>{isVi ? "ĐỘI HÌNH PHÒNG THỦ" : "DEFENSE TEAM"}</span>
              {isDefenseLocked && (
                <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/15 px-1.5 py-0.2 text-[9.5px] font-bold text-amber-600 dark:text-amber-400 border border-amber-500/30 normal-case tracking-normal">
                  <Lock className="h-2.5 w-2.5" />
                  {isVi ? "Đã khóa" : "Locked"}
                </span>
              )}
            </div>

            <div
              className={`grid ${
                isGvg ? "grid-cols-3 gap-2 sm:gap-2.5" : "grid-cols-4 gap-1.5 sm:gap-2.5"
              } w-full justify-items-center sm:justify-items-start`}
            >
              {enemyTeam.slice(0, requiredEnemyCount).map((char, idx) => (
                <DroppableSlot
                  key={`enemy-slot-${idx}`}
                  slotId={`enemy-${idx}`}
                  slotIndex={idx}
                  label={isVi ? `Thủ ${idx + 1}` : `Def ${idx + 1}`}
                  hideLabelOnMobile={!isGvg}
                  disabled={isDefenseLocked}
                  teamType="enemy"
                  character={char}
                  bond={activeChallenge ? char?.bond || null : null}
                  gears={activeChallenge ? char?.gears || [] : []}
                  onRemove={onRemoveSlot}
                  onSelectSlot={onSelectSlot}
                  isSelected={selectedSlotId === `enemy-${idx}`}
                  size="md"
                />
              ))}
            </div>
          </div>

          {/* Center: Sleek VS Badge */}
          <div className="shrink-0 flex items-center justify-center my-1 md:my-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-900 dark:bg-slate-800 text-white font-black text-[11px] shadow-sm border border-slate-700">
              VS
            </div>
          </div>

          {/* Right: Slots ĐỘI HÌNH TẤN CÔNG */}
          <div className="flex-1 w-full flex flex-col items-center sm:items-end">
            <div className="flex items-center gap-1.5 mb-1.5 text-[11px] font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
              <CrossedSwordsIcon className="h-4 w-4 shrink-0" />
              <span>{isVi ? "ĐỘI HÌNH TẤN CÔNG" : "OFFENSE TEAM"}</span>
            </div>

            <div
              className={`grid ${
                isGvg ? "grid-cols-3 gap-2 sm:gap-2.5" : "grid-cols-4 gap-1.5 sm:gap-2.5"
              } w-full justify-items-center sm:justify-items-end`}
            >
              {allyTeam.slice(0, requiredEnemyCount).map((char, idx) => (
                <DroppableSlot
                  key={`ally-slot-${idx}`}
                  slotId={`ally-${idx}`}
                  slotIndex={idx}
                  label={isVi ? `Công ${idx + 1}` : `Atk ${idx + 1}`}
                  hideLabelOnMobile={!isGvg}
                  teamType="ally"
                  character={char}
                  bond={char?.bond}
                  gears={char?.gears}
                  onRemove={onRemoveSlot}
                  onOpenEquipment={onOpenEquipment}
                  onSelectSlot={onSelectSlot}
                  isSelected={selectedSlotId === `ally-${idx}`}
                  size="md"
                />
              ))}
            </div>
          </div>
        </div>

        {/* Expandable Strategy Note (Desktop: giữ nguyên vị trí bên dưới 2 đội hình) */}
        {showNote && (
          <div className="hidden md:block mt-3 pt-3 border-t border-slate-200 dark:border-gray-800 animate-in fade-in slide-in-from-top-1 duration-150">
            <textarea
              rows={2}
              value={strategyNote}
              onChange={(e) => setStrategyNote(e.target.value)}
              placeholder={
                isVi
                  ? "Ghi chú chiến thuật (ví dụ: Thứ tự kỹ năng, dồn sát thương mục tiêu chủ lực, lưu ý xếp đội hình)..."
                  : "Strategy note (e.g. skill turn order, speed tuning, priority target)..."
              }
              className="w-full rounded-lg border border-slate-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-500 dark:placeholder-gray-400 p-2.5 text-xs outline-none transition focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 shadow-xs"
            />
          </div>
        )}
      </div>

      {/* Phần 3: Danh Sách Đội Hình Giải Mã Tự Động Tìm Kiếm (Crowdsourced CounterList) */}
      <div id="counter-solutions-section" className="scroll-mt-20">
        <CounterList
          counters={counters}
          isLoading={isLoadingCounters}
          isReadyToSearch={isReadyToSearch}
          mode={mode}
          enemyCount={enemyCount}
          defenseTeamNames={enemyTeam
            .slice(0, requiredEnemyCount)
            .map((c) => c?.name || "")
            .filter(Boolean)}
          defenseTeamSlots={enemyTeam.slice(0, requiredEnemyCount)}
          isResolvingChallenge={isSolvingChallenge}
          onApplyCounter={onApplyCounterTeam}
          onRefresh={() => fetchCounters(true)}
        />
      </div>

      {/* Modal mời đăng nhập cho khách vãng lai khi bấm nút Tính tốc GVG */}
      {gvgLoginPromptUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => setGvgLoginPromptUrl(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-cyan-600 dark:text-cyan-400 font-bold text-sm">
                <SpeedChevronIcon className="h-4 w-4 text-amber-500 shrink-0" />
                <span>{t("vote_login_title", "Yêu Cầu Đăng Nhập")}</span>
              </div>
              <button
                type="button"
                onClick={() => setGvgLoginPromptUrl(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {isVi
                ? "Đăng nhập tài khoản để sử dụng công cụ Tính Tốc GVG miễn phí."
                : "Sign in to your account to use the GVG Speed Calculator for free."}
            </p>
            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              {isSupabaseConfigured && (
                <button
                  type="button"
                  onClick={() => {
                    const target = gvgLoginPromptUrl;
                    setGvgLoginPromptUrl(null);
                    supabase.auth.signInWithOAuth({
                      provider: "google",
                      options: {
                        redirectTo:
                          typeof window !== "undefined"
                            ? `${window.location.origin}${target}`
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
                onClick={() => setGvgLoginPromptUrl(null)}
                className="min-h-[40px] flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 transition"
              >
                {t("common_close", "Đóng")}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

