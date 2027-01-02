"use client";

import React, { useState, useEffect, useCallback, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  DragStartEvent,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  Character,
  EquippedCharacter,
  SlotCharacter,
} from "@/data/mockCharacters";
import {
  getMasterCharactersMap,
  getCachedMasterCharactersMap,
  resolveLiveCharacter,
} from "@/utils/supabase";
import CharacterPicker from "@/components/matchup/CharacterPicker";
import CharacterCard from "@/components/matchup/CharacterCard";
import GVGMatchupTab from "@/components/matchup/GVGMatchupTab";
import SingleCounterTab from "@/components/matchup/SingleCounterTab";
import MetaTierListTab from "@/components/matchup/MetaTierListTab";
import EquipmentModal from "@/components/matchup/EquipmentModal";
import {
  Crosshair,
  X,
  AlertCircle,
  ArrowUp,
} from "lucide-react";
import {
  CrossedSwordsIcon,
  CombatRecordIcon,
} from "@/components/icons/GameIcons";
import { useLanguage } from "@/contexts/LanguageContext";

type TabMode = "gvg" | "single" | "meta";
type GameMode = "gvg" | "arena";

function MatchupPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const editCounterId = searchParams.get("edit");
  const challengeParam = searchParams.get("challenge");
  const defParam = searchParams.get("def");
  const offParam = searchParams.get("off");
  const modeParam = searchParams.get("mode");
  const postChallengeParam = searchParams.get("post_challenge");
  const { language, t } = useLanguage();
  const isVi = language === "vi";
  const resolveInitialTab = (): TabMode => {
    const winTab =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("tab")
        : null;
    const effectiveTab = tabParam ?? winTab;
    const hasBoardAction =
      Boolean(editCounterId) ||
      Boolean(challengeParam) ||
      postChallengeParam === "1" ||
      Boolean(defParam);
    return !hasBoardAction && effectiveTab === "meta" ? "meta" : "gvg";
  };
  const [activeTab, setActiveTab] = useState<TabMode>(resolveInitialTab);
  const [hasMountedMeta, setHasMountedMeta] = useState<boolean>(
    () => resolveInitialTab() === "meta"
  );
  const [showScrollToBoard, setShowScrollToBoard] = useState(false);
  const [mode, setMode] = useState<GameMode>("gvg");
  const [isEditingCounter, setIsEditingCounter] = useState(false);
  const [isSolvingChallenge, setIsSolvingChallenge] = useState(false);
  const [liveCharMap, setLiveCharMap] = useState<Record<string, Character>>(
    () => getCachedMasterCharactersMap() || {}
  );
  const isDefenseLocked = isEditingCounter || isSolvingChallenge;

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

  // Đồng bộ URL query (?tab=meta vs ?edit / ?challenge / ?post_challenge=1) với tab đang hiển thị
  useEffect(() => {
    if (editCounterId || challengeParam || postChallengeParam === "1" || defParam) {
      setActiveTab("gvg");
      return;
    }
    const winTab =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("tab")
        : null;
    const effectiveTab = tabParam ?? winTab;
    const nextTab: TabMode = effectiveTab === "meta" ? "meta" : "gvg";
    if (nextTab === "meta") {
      setHasMountedMeta(true);
    }
    setActiveTab(nextTab);
  }, [tabParam, editCounterId, challengeParam, postChallengeParam, defParam]);

  // Chỉ hiện nút tròn nhảy nhanh về đầu Bàn Chiến Thuật khi đã cuộn xuống sâu (scrollY > 350)
  useEffect(() => {
    if (activeTab !== "gvg") {
      setShowScrollToBoard(false);
      return;
    }
    const handleScroll = () => {
      setShowScrollToBoard(window.scrollY > 350);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [activeTab]);

  // Lắng nghe chuyển tab tức thì 1 khung hình từ Navbar (ark-home-tab-change) và Back/Forward (popstate)
  useEffect(() => {
    const handleInstantTabChange = (ev: Event) => {
      const detail = (ev as CustomEvent<{ tab?: "pvp" | "meta" }>).detail;
      if (detail?.tab === "meta") {
        setHasMountedMeta(true);
        setActiveTab("meta");
      } else if (detail?.tab === "pvp") {
        setActiveTab("gvg");
      }
    };
    const handlePopState = () => {
      if (window.location.pathname !== "/") return;
      const sp = new URLSearchParams(window.location.search);
      const hasBoardAction =
        sp.get("edit") ||
        sp.get("challenge") ||
        sp.get("post_challenge") === "1" ||
        sp.get("def");
      if (!hasBoardAction && sp.get("tab") === "meta") {
        setHasMountedMeta(true);
        setActiveTab("meta");
      } else {
        setActiveTab("gvg");
      }
    };
    window.addEventListener("ark-home-tab-change", handleInstantTabChange);
    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("ark-home-tab-change", handleInstantTabChange);
      window.removeEventListener("popstate", handlePopState);
    };
  }, []);

  const handleSwitchMainTab = useCallback((nextTab: TabMode) => {
    if (nextTab === "meta") {
      setHasMountedMeta(true);
    }
    setActiveTab(nextTab);
    if (nextTab === "meta" || nextTab === "gvg") {
      const homeTab: "pvp" | "meta" = nextTab === "meta" ? "meta" : "pvp";
      const targetUrl = homeTab === "meta" ? "/?tab=meta" : "/";
      window.history.replaceState(null, "", targetUrl);
      window.dispatchEvent(
        new CustomEvent("ark-home-tab-change", { detail: { tab: homeTab } })
      );
    }
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    });
  }, []);

  // Nạp đội hình phòng thủ từ query ?def=Chloe,Aoi,Lily&mode=gvg (VD: mở từ trang Thử Thách)
  useEffect(() => {
    if (editCounterId || challengeParam || !defParam) return;
    const targetMode: GameMode =
      modeParam?.toLowerCase() === "arena" ? "arena" : "gvg";
    const count = targetMode === "arena" ? 4 : 3;
    const names = defParam
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, count);
    if (names.length === 0) return;

    let cancelled = false;
    (async () => {
      const resolvedMap = await getMasterCharactersMap();
      if (cancelled) return;

      const slots: (EquippedCharacter | null)[] = new Array(count).fill(null);
      names.forEach((name, idx) => {
        const char = resolveLiveCharacter(name, resolvedMap);
        if (char) {
          slots[idx] = { ...char, bond: null, gears: [] };
        }
      });

      const allySlots: (EquippedCharacter | null)[] = new Array(count).fill(null);
      if (offParam) {
        const offNames = offParam
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, count);
        offNames.forEach((name, idx) => {
          const char = resolveLiveCharacter(name, resolvedMap);
          if (char) {
            allySlots[idx] = { ...char, bond: null, gears: [] };
          }
        });
      }

      setMode(targetMode);
      setEnemyTeam(slots);
      setAllyTeam(allySlots);
      setActiveTab("gvg");
    })();

    return () => {
      cancelled = true;
    };
  }, [defParam, offParam, modeParam, editCounterId, challengeParam]);

  // Tab 1: GVG / Arena Matchup
  // GVG: 3 tướng mỗi bên | Arena: 4 tướng mỗi bên (Mặc định GVG khởi tạo 3 ô trống hoàn toàn)
  const [enemyTeam, setEnemyTeam] = useState<(EquippedCharacter | null)[]>([
    null,
    null,
    null,
  ]);
  const [allyTeam, setAllyTeam] = useState<(EquippedCharacter | null)[]>([
    null,
    null,
    null,
  ]);

  // Modal Thiết lập Bond & Gear (EquipmentModal)
  const [isEquipmentModalOpen, setIsEquipmentModalOpen] = useState(false);
  const [editingSlotInfo, setEditingSlotInfo] = useState<{
    slotId: string;
    character: EquippedCharacter;
  } | null>(null);

  // Tab 2: Single Counter (1 Target, 3 Strong, 3 Weak) - Mặc định trống hoàn toàn
  const [targetCharacter, setTargetCharacter] = useState<Character | null>(null);
  const [strongCounters, setStrongCounters] = useState<(Character | null)[]>([
    null,
    null,
    null,
  ]);
  const [weakCounters, setWeakCounters] = useState<(Character | null)[]>([
    null,
    null,
    null,
  ]);

  // Drag Overlay active character
  const [activeCharacter, setActiveCharacter] = useState<Character | null>(null);

  // Mobile Bottom Sheet Picker state (< 1024px)
  const [mobileSelectingSlot, setMobileSelectingSlot] = useState<{
    slotId: string;
    teamType: "enemy" | "ally";
    slotIndex: number;
  } | null>(null);

  const [boardToast, setBoardToast] = useState<string | null>(null);
  const showBoardToast = (msg: string) => {
    setBoardToast(msg);
    setTimeout(() => setBoardToast(null), 3000);
  };

  const isSameHero = (a: Character | null | undefined, b: Character) =>
    Boolean(a && (a.id === b.id || a.name.trim().toLowerCase() === b.name.trim().toLowerCase()));

  const maxSlots = mode === "gvg" ? 3 : 4;
  const selectedEnemyIds = enemyTeam
    .slice(0, maxSlots)
    .filter(Boolean)
    .map((c) => c!.id);
  const selectedAllyIds = allyTeam
    .slice(0, maxSlots)
    .filter(Boolean)
    .map((c) => c!.id);
  const currentDesktopSide: "enemy" | "ally" =
    isDefenseLocked || selectedEnemyIds.length >= maxSlots ? "ally" : "enemy";

  const handleLoadEditMatchup = useCallback(
    (
      defSlots: (EquippedCharacter | null)[],
      offSlots: (EquippedCharacter | null)[],
      targetMode: GameMode
    ) => {
      setMode(targetMode);
      setEnemyTeam(defSlots);
      setAllyTeam(offSlots);
      setActiveTab("gvg");
    },
    []
  );

  const handleLoadChallengeMatchup = useCallback(
    (defSlots: (EquippedCharacter | null)[], targetMode: GameMode) => {
      setMode(targetMode);
      setEnemyTeam(defSlots);
      setAllyTeam(new Array(targetMode === "arena" ? 4 : 3).fill(null));
      setActiveTab("gvg");
    },
    []
  );

  const handleMobileSelectSlot = (
    slotId: string,
    teamType: "enemy" | "ally" | "neutral",
    slotIndex: number
  ) => {
    if (isDefenseLocked && teamType === "enemy") {
      showBoardToast(
        isSolvingChallenge
          ? isVi
            ? "Đội hình phòng thủ được khóa khi phá giải Thử Thách!"
            : "Defense team is locked while solving a Challenge!"
          : isVi
          ? "Đội hình phòng thủ được khóa khi chỉnh sửa bài giải mã!"
          : "Defense team is locked while editing a solution!"
      );
      return;
    }
    if (teamType === "enemy" || teamType === "ally") {
      setMobileSelectingSlot({ slotId, teamType, slotIndex });
    }
  };

  const handleMobileSelectCharacter = (character: Character) => {
    if (!mobileSelectingSlot) return;

    const { teamType, slotIndex } = mobileSelectingSlot;

    if (teamType === "enemy") {
      const isDup = enemyTeam
        .slice(0, maxSlots)
        .some((c, i) => i !== slotIndex && isSameHero(c, character));
      if (isDup) {
        showBoardToast(
          isVi
            ? `${character.name} đã có mặt trong Đội Phòng Thủ!`
            : `${character.name} is already in the Defense Team!`
        );
        return;
      }

      const nextEnemy = [...enemyTeam];
      nextEnemy[slotIndex] = { ...character, bond: null, gears: [] };
      setEnemyTeam(nextEnemy);

      // Tự động tìm ô trống tiếp theo trong đội hình phòng thủ
      let nextEmptyIndex = -1;
      for (let i = 0; i < maxSlots; i++) {
        if (i !== slotIndex && !nextEnemy[i]) {
          nextEmptyIndex = i;
          break;
        }
      }

      if (nextEmptyIndex !== -1) {
        setMobileSelectingSlot({
          slotId: `enemy-${nextEmptyIndex}`,
          teamType: "enemy",
          slotIndex: nextEmptyIndex,
        });
      } else {
        // Đã đủ tướng -> Tự động đóng Drawer
        setMobileSelectingSlot(null);
      }
    } else if (teamType === "ally") {
      const isDup = allyTeam
        .slice(0, maxSlots)
        .some((c, i) => i !== slotIndex && isSameHero(c, character));
      if (isDup) {
        showBoardToast(
          isVi
            ? `${character.name} đã có mặt trong Đội Tấn Công!`
            : `${character.name} is already in the Offense Team!`
        );
        return;
      }

      const nextAlly = [...allyTeam];
      nextAlly[slotIndex] = { ...character, bond: null, gears: [] };
      setAllyTeam(nextAlly);

      // Tự động tìm ô trống tiếp theo trong đội hình tấn công
      let nextEmptyIndex = -1;
      for (let i = 0; i < maxSlots; i++) {
        if (i !== slotIndex && !nextAlly[i]) {
          nextEmptyIndex = i;
          break;
        }
      }

      if (nextEmptyIndex !== -1) {
        setMobileSelectingSlot({
          slotId: `ally-${nextEmptyIndex}`,
          teamType: "ally",
          slotIndex: nextEmptyIndex,
        });
      } else {
        // Đã đủ tướng -> Tự động đóng Drawer
        setMobileSelectingSlot(null);
      }
    }
  };

  // Configure Sensors (PointerSensor + TouchSensor cho thao tác kéo thả mượt trên mobile)
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 6,
      },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 150,
        tolerance: 5,
      },
    })
  );

  const handleDragStart = (event: DragStartEvent) => {
    const data = event.active.data.current;
    if (data && data.character) {
      setActiveCharacter(data.character);
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveCharacter(null);

    const activeData = active.data.current;
    if (!activeData || !activeData.character) return;

    const character: Character = activeData.character;
    const fromSlotId: string | undefined = activeData.fromSlotId;

    // Kéo ra ngoài vùng hợp lệ -> gỡ khỏi slot nếu kéo từ slot ra (trừ khi ô Thủ đang khóa)
    if (!over) {
      if (fromSlotId) {
        if (isDefenseLocked && fromSlotId.startsWith("enemy-")) return;
        removeSlot(fromSlotId);
      }
      return;
    }

    const overId = String(over.id);

    if (
      isDefenseLocked &&
      (overId.startsWith("enemy-") || (fromSlotId && fromSlotId.startsWith("enemy-")))
    ) {
      showBoardToast(
        isSolvingChallenge
          ? isVi
            ? "Đội hình phòng thủ được khóa khi phá giải Thử Thách!"
            : "Defense team is locked while solving a Challenge!"
          : isVi
          ? "Đội hình phòng thủ được khóa để giữ nguyên lượt thích!"
          : "Defense team is locked to preserve votes!"
      );
      return;
    }

    // Tab 1: Thả vào ô Đội Phòng Thủ (enemy-) — Khóa Bond/Gear trên Thủ
    if (overId.startsWith("enemy-")) {
      const targetIdx = parseInt(overId.replace("enemy-", ""), 10);
      if (!isNaN(targetIdx) && targetIdx < maxSlots) {
        if (fromSlotId && fromSlotId.startsWith("enemy-")) {
          const fromIdx = parseInt(fromSlotId.replace("enemy-", ""), 10);
          if (fromIdx === targetIdx || isNaN(fromIdx)) return;
          setEnemyTeam((prev) => {
            const next = [...prev];
            const sourceItem = next[fromIdx]
              ? { ...next[fromIdx]!, bond: null, gears: [] }
              : null;
            const targetItem = next[targetIdx]
              ? { ...next[targetIdx]!, bond: null, gears: [] }
              : null;
            next[targetIdx] = sourceItem;
            next[fromIdx] = targetItem;
            return next;
          });
          return;
        }

        const isDup = enemyTeam
          .slice(0, maxSlots)
          .some((c, i) => i !== targetIdx && isSameHero(c, character));
        if (isDup) {
          showBoardToast(
            isVi
              ? `${character.name} đã có mặt trong Đội Phòng Thủ!`
              : `${character.name} is already in the Defense Team!`
          );
          return;
        }

        if (fromSlotId) removeSlot(fromSlotId);
        const defChar: EquippedCharacter = {
          ...character,
          bond: null,
          gears: [],
        };
        setEnemyTeam((prev) => {
          const next = [...prev];
          next[targetIdx] = defChar;
          return next;
        });
      }
      return;
    }

    // Tab 1: Thả vào ô Đội Tấn Công (ally-) — Swap giữ nguyên Bond/Gear
    if (overId.startsWith("ally-")) {
      const targetIdx = parseInt(overId.replace("ally-", ""), 10);
      if (!isNaN(targetIdx) && targetIdx < maxSlots) {
        if (fromSlotId && fromSlotId.startsWith("ally-")) {
          const fromIdx = parseInt(fromSlotId.replace("ally-", ""), 10);
          if (fromIdx === targetIdx || isNaN(fromIdx)) return;
          setAllyTeam((prev) => {
            const next = [...prev];
            const temp = next[targetIdx];
            next[targetIdx] = next[fromIdx];
            next[fromIdx] = temp;
            return next;
          });
          return;
        }

        const isDup = allyTeam
          .slice(0, maxSlots)
          .some((c, i) => i !== targetIdx && isSameHero(c, character));
        if (isDup) {
          showBoardToast(
            isVi
              ? `${character.name} đã có mặt trong Đội Tấn Công!`
              : `${character.name} is already in the Offense Team!`
          );
          return;
        }

        if (fromSlotId) removeSlot(fromSlotId);
        const equippedChar: EquippedCharacter = {
          ...character,
          bond: activeData.bond !== undefined ? activeData.bond : ((character as EquippedCharacter).bond || null),
          gears: activeData.gears !== undefined ? activeData.gears : ((character as EquippedCharacter).gears || []),
        };
        setAllyTeam((prev) => {
          const next = [...prev];
          next[targetIdx] = equippedChar;
          return next;
        });
      }
      return;
    }

    // Tab 2: Thả vào ô Single Counter
    if (overId === "single-target") {
      if (fromSlotId) removeSlot(fromSlotId);
      setTargetCharacter(character);
      return;
    }

    if (overId.startsWith("single-strong-")) {
      const targetIdx = parseInt(overId.replace("single-strong-", ""), 10);
      if (!isNaN(targetIdx)) {
        if (fromSlotId) removeSlot(fromSlotId);
        setStrongCounters((prev) => {
          const next = [...prev];
          next[targetIdx] = character;
          return next;
        });
      }
      return;
    }

    if (overId.startsWith("single-weak-")) {
      const targetIdx = parseInt(overId.replace("single-weak-", ""), 10);
      if (!isNaN(targetIdx)) {
        if (fromSlotId) removeSlot(fromSlotId);
        setWeakCounters((prev) => {
          const next = [...prev];
          next[targetIdx] = character;
          return next;
        });
      }
      return;
    }
  };

  // Helper xóa một ô theo ID
  const removeSlot = (slotId: string) => {
    if (slotId.startsWith("enemy-")) {
      if (isDefenseLocked) return;
      const idx = parseInt(slotId.replace("enemy-", ""), 10);
      setEnemyTeam((prev) => {
        const next = [...prev];
        next[idx] = null;
        return next;
      });
    } else if (slotId.startsWith("ally-")) {
      const idx = parseInt(slotId.replace("ally-", ""), 10);
      setAllyTeam((prev) => {
        const next = [...prev];
        next[idx] = null;
        return next;
      });
    } else if (slotId === "single-target") {
      setTargetCharacter(null);
    } else if (slotId.startsWith("single-strong-")) {
      const idx = parseInt(slotId.replace("single-strong-", ""), 10);
      setStrongCounters((prev) => {
        const next = [...prev];
        next[idx] = null;
        return next;
      });
    } else if (slotId.startsWith("single-weak-")) {
      const idx = parseInt(slotId.replace("single-weak-", ""), 10);
      setWeakCounters((prev) => {
        const next = [...prev];
        next[idx] = null;
        return next;
      });
    }
  };

  // Xử lý chuyển đổi Mode GVG vs Arena: tự động cắt giảm (3) hoặc mở rộng (4)
  const handleModeChange = (newMode: GameMode) => {
    if (isDefenseLocked) return;
    setMode(newMode);
    const targetLength = newMode === "gvg" ? 3 : 4;
    setEnemyTeam((prev) => {
      const next = [...prev];
      if (next.length > targetLength) {
        return next.slice(0, targetLength);
      }
      while (next.length < targetLength) {
        next.push(null);
      }
      return next;
    });
    setAllyTeam((prev) => {
      const next = [...prev];
      if (next.length > targetLength) {
        return next.slice(0, targetLength);
      }
      while (next.length < targetLength) {
        next.push(null);
      }
      return next;
    });
  };

  const handleClearEnemy = () => {
    if (isDefenseLocked) return;
    const maxSlots = mode === "gvg" ? 3 : 4;
    setEnemyTeam(new Array(maxSlots).fill(null));
  };

  const handleClearAlly = () => {
    const maxSlots = mode === "gvg" ? 3 : 4;
    setAllyTeam(new Array(maxSlots).fill(null));
  };

  const handleSwapTeams = () => {
    if (isDefenseLocked) return;
    const newEnemy = allyTeam.map((c) => (c ? { ...c, bond: null, gears: [] } : null));
    const newAlly = [...enemyTeam];
    setEnemyTeam(newEnemy);
    setAllyTeam(newAlly);
  };

  const handleClearAll = () => {
    const maxSlots = mode === "gvg" ? 3 : 4;
    if (!isDefenseLocked) {
      setEnemyTeam(new Array(maxSlots).fill(null));
    }
    setAllyTeam(new Array(maxSlots).fill(null));
  };

  // Mở modal cài đặt trang bị (chỉ cho phép cho Đội hình Tấn công)
  const handleOpenEquipment = (slotId: string) => {
    if (!slotId.startsWith("ally-")) return;
    const idx = parseInt(slotId.replace("ally-", ""), 10);
    const char = allyTeam[idx];
    if (char) {
      setEditingSlotInfo({ slotId, character: char });
      setIsEquipmentModalOpen(true);
    }
  };

  // Lưu cài đặt trang bị từ modal vào slot
  const handleSaveEquipment = (equipment: { bond: string | null; gears: string[] }) => {
    if (!editingSlotInfo) return;
    const { slotId } = editingSlotInfo;
    if (slotId.startsWith("enemy-")) {
      const idx = parseInt(slotId.replace("enemy-", ""), 10);
      setEnemyTeam((prev) => {
        const next = [...prev];
        if (next[idx]) {
          next[idx] = {
            ...next[idx]!,
            bond: equipment.bond,
            gears: equipment.gears,
          };
        }
        return next;
      });
    } else if (slotId.startsWith("ally-")) {
      const idx = parseInt(slotId.replace("ally-", ""), 10);
      setAllyTeam((prev) => {
        const next = [...prev];
        if (next[idx]) {
          next[idx] = {
            ...next[idx]!,
            bond: equipment.bond,
            gears: equipment.gears,
          };
        }
        return next;
      });
    }
    setIsEquipmentModalOpen(false);
    setEditingSlotInfo(null);
  };

  // Click nhanh vào tướng ở Kho Tướng để tự động thêm vào ô trống tiếp theo
  const handleQuickSelect = (char: Character) => {
    if (activeTab === "gvg") {
      const currentEnemyCount = enemyTeam.slice(0, maxSlots).filter(Boolean).length;
      const emptyEnemyIdx = enemyTeam.slice(0, maxSlots).findIndex((c) => c === null);

      // Nếu đội địch chưa đủ số tướng cho phép (và không đang khóa đội thủ), ưu tiên điền vào slot địch
      if (!isDefenseLocked && currentEnemyCount < maxSlots && emptyEnemyIdx !== -1) {
        if (enemyTeam.slice(0, maxSlots).some((c) => isSameHero(c, char))) {
          showBoardToast(
            isVi
              ? `${char.name} đã có mặt trong Đội Phòng Thủ!`
              : `${char.name} is already in the Defense Team!`
          );
          return;
        }
        setEnemyTeam((prev) => {
          const next = [...prev];
          next[emptyEnemyIdx] = { ...char, bond: null, gears: [] };
          return next;
        });
        return;
      }

      // Khi địch đã đủ, tự động điền vào slot phe ta (không trùng)
      const currentAllyCount = allyTeam.slice(0, maxSlots).filter(Boolean).length;
      const emptyAllyIdx = allyTeam.slice(0, maxSlots).findIndex((c) => c === null);

      if (currentAllyCount < maxSlots && emptyAllyIdx !== -1) {
        if (allyTeam.slice(0, maxSlots).some((c) => isSameHero(c, char))) {
          showBoardToast(
            isVi
              ? `${char.name} đã có mặt trong Đội Tấn Công!`
              : `${char.name} is already in the Offense Team!`
          );
          return;
        }
        setAllyTeam((prev) => {
          const next = [...prev];
          next[emptyAllyIdx] = { ...char, bond: null, gears: [] };
          return next;
        });
      }
    } else if (activeTab === "single") {
      if (!targetCharacter) {
        setTargetCharacter(char);
        return;
      }
      const emptyStrongIdx = strongCounters.findIndex((c) => c === null);
      if (emptyStrongIdx !== -1) {
        setStrongCounters((prev) => {
          const next = [...prev];
          next[emptyStrongIdx] = char;
          return next;
        });
      }
    }
  };

  // Áp dụng đội hình counter từ cộng đồng vào phe ta (Phần 3 & 4)
  const handleApplyCounterTeam = (counterTeam: (string | SlotCharacter)[]) => {
    const maxSlots = mode === "gvg" ? 3 : 4;
    const mapped = counterTeam.map((item) => {
      if (!item) return null;
      const name = typeof item === "string" ? item : item.name;
      const bond = typeof item === "object" ? item.bond : null;
      const gears = typeof item === "object" ? item.gears : [];
      const baseChar = resolveLiveCharacter(name, liveCharMap);
      if (!baseChar) return null;
      return {
        ...baseChar,
        bond: bond || null,
        gears: gears || [],
      } as EquippedCharacter;
    });
    while (mapped.length < maxSlots) {
      mapped.push(null);
    }
    setAllyTeam(mapped.slice(0, maxSlots));
  };

  // Nạp từ Meta Tier List sang Tab 1 GVG Matchup (Phần 4 - Kích hoạt Auto-Search)
  const handleLoadMetaToMatchup = (
    defense: Character[],
    counter?: Character[],
    targetMode?: GameMode
  ) => {
    const finalMode =
      targetMode || (defense.filter(Boolean).length > 3 ? "arena" : "gvg");
    setMode(finalMode);

    const targetMaxSlots = finalMode === "gvg" ? 3 : 4;
    const paddedDefense: (EquippedCharacter | null)[] = defense.map((c) =>
      c ? { ...c, bond: null, gears: [] } : null
    );
    while (paddedDefense.length < targetMaxSlots) {
      paddedDefense.push(null);
    }
    setEnemyTeam(paddedDefense.slice(0, targetMaxSlots));

    if (counter && counter.length > 0) {
      const paddedCounter: (Character | null)[] = [...counter];
      while (paddedCounter.length < targetMaxSlots) {
        paddedCounter.push(null);
      }
      setAllyTeam(paddedCounter.slice(0, targetMaxSlots));
    } else {
      setAllyTeam(new Array(targetMaxSlots).fill(null));
    }

    // Chuyển sang Tab Bàn Chiến Thuật -> đồng bộ tức thì 1 khung hình & cuộn lên đỉnh trang
    setActiveTab("gvg");
    if (typeof window !== "undefined" && window.location.search.includes("tab=meta")) {
      window.history.replaceState(null, "", "/");
    }
    window.dispatchEvent(
      new CustomEvent("ark-home-tab-change", { detail: { tab: "pvp" } })
    );
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    });
  };

  return (
    <DndContext
      id="matchup-dnd-context"
      sensors={sensors}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveCharacter(null)}
    >
      <main className="flex-1 w-full bg-slate-50 dark:bg-slate-950 transition-colors duration-150 scroll-mt-14 md:scroll-mt-16">
        <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 pt-2.5 sm:pt-6 pb-8 sm:pb-10 space-y-2.5 sm:space-y-4">
          {/* Page Header: Title & Desktop 2-Tab Switcher (ẩn hoàn toàn trên Mobile vì đã có trên Bottom Nav) */}
          <div className="hidden md:flex md:flex-row md:items-center justify-between gap-2.5 pb-2.5 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h1 className="text-base sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white uppercase">
                {t("home_title", "Khắc Chế & Đội Hình Meta")}
              </h1>
              <p className="hidden sm:block text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t("home_subtitle", "Bàn Chiến Thuật bố trận và phân tích tương khắc nhân vật Ark Re:Code")}
              </p>
            </div>

            {/* Mode Switcher Tabs — ẩn trên Mobile (md:hidden), hiện 2 tab PvP Matchup | Meta Tier List trên PC */}
            <div className="hidden md:flex items-center gap-1 p-1 rounded-lg bg-slate-200/80 dark:bg-slate-900 border border-slate-300/80 dark:border-slate-800 shrink-0">
              <button
                type="button"
                onClick={() => handleSwitchMainTab("gvg")}
                className={`min-h-[38px] flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-semibold text-center whitespace-nowrap transition-all ${
                  activeTab === "gvg"
                    ? "bg-white text-cyan-700 dark:bg-cyan-600 dark:text-white"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                }`}
              >
                <CrossedSwordsIcon className="h-4 w-4 shrink-0" />
                <span>{t("home_tab_gvg", "PvP Matchup")}</span>
              </button>

              {/* Tạm ẩn nút tab Đơn Mục Tiêu (giữ nguyên code để dễ mở lại sau này) */}
              <button
                type="button"
                onClick={() => handleSwitchMainTab("single")}
                className={`hidden min-h-[38px] items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-semibold text-center whitespace-nowrap transition-all ${
                  activeTab === "single"
                    ? "bg-white text-cyan-700 dark:bg-cyan-600 dark:text-white"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                }`}
              >
                <Crosshair className="h-3.5 w-3.5 shrink-0" />
                <span>{t("home_tab_single", "Đơn Mục Tiêu")}</span>
              </button>

              <button
                type="button"
                onClick={() => handleSwitchMainTab("meta")}
                className={`min-h-[38px] flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-semibold text-center whitespace-nowrap transition-all ${
                  activeTab === "meta"
                    ? "bg-white text-cyan-700 dark:bg-cyan-600 dark:text-white"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                }`}
              >
                <CombatRecordIcon className="h-4 w-4 shrink-0" />
                <span>{t("home_tab_meta", "Meta Tier List")}</span>
              </button>
            </div>
          </div>

          {/* Main Content Area: Giữ mount MetaTierListTab sau lần mở đầu để chuyển tab Khắc Chế ↔ Meta tức thì 0ms */}
          {hasMountedMeta && (
            <div className={activeTab === "meta" ? "md:pt-2 block" : "hidden"}>
              <MetaTierListTab
                onLoadToMatchup={handleLoadMetaToMatchup}
                isActive={activeTab === "meta"}
              />
            </div>
          )}

          {/* Bố cục 2 cột trên Desktop: Bàn Chiến Thuật cuộn tự nhiên theo trang, Kho Tướng sticky bên phải */}
          <div
            className={
              activeTab === "meta"
                ? "hidden"
                : "flex flex-col lg:grid lg:grid-cols-12 gap-4 items-start pt-1"
            }
          >
            {/* Cột Trái (8/12 cột): Bàn Chiến Thuật và CounterList cuộn mượt tự nhiên không scroll trap */}
            <div className="lg:col-span-8 w-full flex flex-col space-y-4">
              {activeTab !== "single" && (
                <GVGMatchupTab
                  mode={mode}
                  onModeChange={handleModeChange}
                  enemyTeam={enemyTeam}
                  allyTeam={allyTeam}
                  onRemoveSlot={removeSlot}
                  onOpenEquipment={handleOpenEquipment}
                  onClearEnemy={handleClearEnemy}
                  onClearAlly={handleClearAlly}
                  onSwapTeams={handleSwapTeams}
                  onClearAll={handleClearAll}
                  onApplyCounterTeam={handleApplyCounterTeam}
                  onSelectSlot={handleMobileSelectSlot}
                  selectedSlotId={mobileSelectingSlot?.slotId || null}
                  editCounterId={editCounterId}
                  onEditingStateChange={setIsEditingCounter}
                  onLoadEditMatchup={handleLoadEditMatchup}
                  challengeId={challengeParam}
                  onSolvingChallengeStateChange={setIsSolvingChallenge}
                  onLoadChallengeMatchup={handleLoadChallengeMatchup}
                />
              )}

              {activeTab === "single" && (
                <SingleCounterTab
                  targetCharacter={targetCharacter}
                  strongCounters={strongCounters}
                  weakCounters={weakCounters}
                  onRemoveSlot={removeSlot}
                  onClearSingle={() => {
                    setTargetCharacter(null);
                    setStrongCounters([null, null, null]);
                    setWeakCounters([null, null, null]);
                  }}
                />
              )}
            </div>

            {/* Cột Phải (4/12 cột): Cố định sticky khi người dùng cuộn xem danh sách giải mã bên dưới */}
            <div className="hidden lg:flex lg:col-span-4 flex-col lg:sticky lg:top-20 lg:self-start lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto overscroll-contain pr-1">
              <CharacterPicker
                onQuickSelect={handleQuickSelect}
                selectedEnemyIds={activeTab === "gvg" ? selectedEnemyIds : []}
                selectedAllyIds={activeTab === "gvg" ? selectedAllyIds : []}
                activePickingSide={activeTab === "gvg" ? currentDesktopSide : undefined}
              />
            </div>
          </div>
        </div>
      </main>

      {/* Drag Overlay đặt tại Root ngoài mọi container có scrollbar */}
      <DragOverlay zIndex={1000} dropAnimation={null}>
        {activeCharacter ? (
          <CharacterCard character={activeCharacter} isOverlay isDraggable={false} size="md" />
        ) : null}
      </DragOverlay>

      {/* Modal Thiết lập Bond & Gear (EquipmentModal) */}
      <EquipmentModal
        isOpen={isEquipmentModalOpen}
        character={editingSlotInfo?.character || null}
        currentBond={editingSlotInfo?.character.bond}
        currentGears={editingSlotInfo?.character.gears}
        onClose={() => {
          setIsEquipmentModalOpen(false);
          setEditingSlotInfo(null);
        }}
        onSave={handleSaveEquipment}
      />

      {/* Mobile Character Picker Bottom Sheet Drawer (< 1024px / lg:hidden) */}
      {mobileSelectingSlot && (
        <div className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
            onClick={() => setMobileSelectingSlot(null)}
          />

          {/* Drawer Panel */}
          <div className="relative z-10 flex flex-col max-h-[85vh] rounded-t-3xl border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl animate-in slide-in-from-bottom duration-200">
            {/* Drag Handle */}
            <div className="w-12 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto my-2.5 shrink-0" />

            {/* Header */}
            <div className="flex items-center justify-between px-4 pb-2 border-b border-slate-100 dark:border-slate-800 shrink-0">
              <div className="flex items-center gap-2">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-lg font-bold text-xs ${
                    mobileSelectingSlot.teamType === "enemy"
                      ? "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                      : "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400"
                  }`}
                >
                  {mobileSelectingSlot.slotIndex + 1}
                </span>
                <div>
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                    {t("home_picker_select", "Chọn tướng:")}{" "}
                    <span
                      className={
                        mobileSelectingSlot.teamType === "enemy"
                          ? "text-rose-600 dark:text-rose-400 font-extrabold"
                          : "text-cyan-600 dark:text-cyan-400 font-extrabold"
                      }
                    >
                      {mobileSelectingSlot.teamType === "enemy"
                        ? t("home_picker_enemy", "Đội Phòng Thủ")
                        : t("home_picker_ally", "Đội Tấn Công")}
                    </span>{" "}
                    ({t("home_picker_slot", "Ô")} {mobileSelectingSlot.slotIndex + 1})
                  </h3>
                  <p className="text-[10px] text-slate-400">
                    {t("home_picker_hint", "Bấm tướng để nạp. Tự động chuyển sang ô trống tiếp theo.")}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setMobileSelectingSlot(null)}
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                aria-label={isVi ? "Đóng bảng chọn tướng" : "Close hero picker"}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Scrollable Character Picker Body */}
            <div className="flex-1 overflow-y-auto overscroll-contain p-3">
              <CharacterPicker
                onQuickSelect={handleMobileSelectCharacter}
                selectedEnemyIds={selectedEnemyIds}
                selectedAllyIds={selectedAllyIds}
                activePickingSide={mobileSelectingSlot.teamType}
              />
            </div>
          </div>
        </div>
      )}

      {/* Nút tròn nhảy nhanh về đầu Bàn Chiến Thuật — CHỈ hiện trên Mobile khi đã cuộn sâu (scrollY > 350) */}
      {activeTab === "gvg" && !mobileSelectingSlot && (
        <button
          type="button"
          onClick={() => {
            const target = document.getElementById("tactical-board-top");
            if (target) {
              target.scrollIntoView({ behavior: "smooth", block: "start" });
            } else {
              window.scrollTo({ top: 0, behavior: "smooth" });
            }
          }}
          aria-label={isVi ? "Lên đầu bàn chiến thuật" : "Scroll to Tactical Board"}
          aria-hidden={!showScrollToBoard}
          tabIndex={showScrollToBoard ? 0 : -1}
          className={`md:hidden fixed bottom-[76px] right-3 z-40 inline-flex items-center justify-center w-10 h-10 rounded-full bg-slate-900/90 dark:bg-cyan-600/95 hover:bg-slate-800 dark:hover:bg-cyan-500 text-white shadow-lg border border-white/15 active:scale-95 transition-all duration-200 ${
            showScrollToBoard
              ? "opacity-100 translate-y-0 pointer-events-auto"
              : "opacity-0 translate-y-3 pointer-events-none"
          }`}
        >
          <ArrowUp className="h-4 w-4 shrink-0" />
        </button>
      )}

      {/* Toast cảnh báo trùng tướng hoặc thao tác trên Bàn Chiến Thuật */}
      {boardToast && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 sm:left-auto sm:translate-x-0 sm:right-6 z-50 flex items-center gap-2 rounded-xl bg-amber-600 text-white px-4 py-2.5 text-xs font-bold shadow-2xl border border-amber-400/50 animate-in fade-in slide-in-from-bottom-2 duration-200 max-w-[90vw]">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{boardToast}</span>
        </div>
      )}
    </DndContext>
  );
}

export default function MatchupPage() {
  return (
    <Suspense
      fallback={
        <main className="flex-1 w-full bg-slate-50 dark:bg-slate-950 transition-colors duration-150 scroll-mt-14 md:scroll-mt-16">
          <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 pt-2.5 sm:pt-6 pb-8 sm:pb-10 space-y-3">
            <div className="h-7 w-56 rounded-lg bg-slate-200/70 dark:bg-slate-900/80 animate-pulse" />
            <div className="h-64 w-full rounded-xl bg-slate-200/50 dark:bg-slate-900/50 animate-pulse" />
          </div>
        </main>
      }
    >
      <MatchupPageContent />
    </Suspense>
  );
}
