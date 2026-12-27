"use client";

import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { User } from "@supabase/supabase-js";
import {
  Copy,
  Check,
  X,
  Plus,
  ChevronDown,
  ChevronUp,
  Zap,
  Sparkles,
  CloudUpload,
  Search,
  Loader2,
  AlertCircle,
  RotateCcw,
  Shield,
  ShieldAlert,
  Lock,
  ArrowLeft,
} from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { computeSpeed } from "@/utils/gvgMath";
import { REAL_CHARACTERS, BONDS } from "@/data/mockCharacters";
import CustomSelect from "@/components/ui/CustomSelect";
import {
  supabase,
  isSupabaseConfigured,
  MasterBondRecord,
  fetchAllTelemetryStats,
  saveCharacterTelemetry,
  matchesVietnameseSearch,
  CharacterTelemetryStats,
  CharacterTelemetryRecord,
} from "@/utils/supabase";

export type TowerId = "top" | "mid" | "bot" | "main";

export const ALL_TOWERS: {
  id: TowerId;
  name: string;
  nameEn: string;
  shortName: string;
  shortNameEn: string;
}[] = [
  { id: "top", name: "Tháp trên", nameEn: "Top Tower", shortName: "Trên", shortNameEn: "Top" },
  { id: "mid", name: "Tháp giữa", nameEn: "Mid Tower", shortName: "Giữa", shortNameEn: "Mid" },
  { id: "bot", name: "Tháp dưới", nameEn: "Bottom Tower", shortName: "Dưới", shortNameEn: "Bot" },
  { id: "main", name: "Nhà chính", nameEn: "Main Stronghold", shortName: "Chính", shortNameEn: "Main" },
];

export interface AllyRow {
  name: string;
  start: string;
  end: string;
  speed: string;
}

export interface EnemyRow {
  name: string;
  start: string;
  end: string;
}

export interface ExtraRow {
  bond: string;
  hp: string;
  hasImmunity: boolean;
}

export interface TowerData {
  topAllies: AllyRow[];
  bottomAllies: AllyRow[];
  topEnemies: EnemyRow[];
  bottomEnemies: EnemyRow[];
  topExtras: ExtraRow[];
  bottomExtras: ExtraRow[];
  topResults: any[];
  bottomResults: any[];
}

const getInitialAllies = (): AllyRow[] =>
  Array.from({ length: 3 }, () => ({ name: "", start: "", end: "", speed: "" }));

const getInitialEnemies = (): EnemyRow[] =>
  Array.from({ length: 3 }, () => ({ name: "", start: "", end: "" }));

const getInitialExtras = (): ExtraRow[] =>
  Array.from({ length: 3 }, () => ({ bond: "", hp: "", hasImmunity: false }));

const createDefaultTowerData = (): TowerData => ({
  topAllies: getInitialAllies(),
  bottomAllies: getInitialAllies(),
  topEnemies: getInitialEnemies(),
  bottomEnemies: getInitialEnemies(),
  topExtras: getInitialExtras(),
  bottomExtras: getInitialExtras(),
  topResults: [],
  bottomResults: [],
});

const clampAg = (val: string) => {
  if (val === "") return "";
  const num = Number(val);
  if (num > 5) return "5";
  if (num < 0) return "0";
  return val;
};

const hasRoundData = (
  allies: AllyRow[],
  enemies: EnemyRow[],
  results: any[]
) =>
  results.length > 0 ||
  allies.some((a) => a.name.trim() || a.speed.trim() || a.start.trim() || a.end.trim()) ||
  enemies.some((e) => e.name.trim() || e.start.trim() || e.end.trim());

const hasTowerData = (tData?: TowerData) => {
  if (!tData) return false;
  return (
    hasRoundData(tData.topAllies, tData.topEnemies, tData.topResults) ||
    hasRoundData(tData.bottomAllies, tData.bottomEnemies, tData.bottomResults)
  );
};

const handleEnterKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
  if (e.key === "Enter") {
    e.preventDefault();
    e.currentTarget.blur();
  }
};

/* =========================================================================
   COMPONENT: SearchableSelectInput (Autocomplete Tướng & Bond Đa Ngôn Ngữ)
   ========================================================================= */
interface SearchableSelectInputProps {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  className?: string;
  type: "character" | "bond";
  characters: { id: string; name: string; avatarUrl?: string; role?: string }[];
  bonds: MasterBondRecord[];
  allBonds?: MasterBondRecord[];
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
}

function SearchableSelectInput({
  value,
  onChange,
  placeholder,
  className,
  type,
  characters,
  bonds,
  allBonds,
  onKeyDown,
}: SearchableSelectInputProps) {
  const { hideNsfwBonds } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [dropdownPos, setDropdownPos] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    width: number;
    maxHeight: number;
    openUpward: boolean;
  }>({
    top: 0,
    left: 0,
    width: 220,
    maxHeight: 260,
    openUpward: false,
  });
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Compute display query from value (e.g. bond_id -> Name + VI)
  const getDisplayFromValue = useCallback(
    (val: string) => {
      if (!val) return "";
      if (type === "bond") {
        const pool = allBonds || bonds;
        const bObj = pool.find((b) => b.id === val || b.name === val);
        if (bObj) {
          return bObj.name_vi ? `${bObj.name} (${bObj.name_vi})` : bObj.name;
        }
      }
      return val;
    },
    [type, bonds, allBonds]
  );

  const [query, setQuery] = useState(() => getDisplayFromValue(value));

  useEffect(() => {
    setQuery(getDisplayFromValue(value));
  }, [value, getDisplayFromValue]);

  // Dropdown portal position calculation (auto-flip + visualViewport, không bị cắt khuất)
  const updatePosition = useCallback(() => {
    if (inputRef.current) {
      const rect = inputRef.current.getBoundingClientRect();
      const vw = window.visualViewport?.width ?? window.innerWidth;
      const vh = window.visualViewport?.height ?? window.innerHeight;
      const viewportTop = window.visualViewport?.offsetTop ?? 0;

      const spaceBelow = viewportTop + vh - rect.bottom - 12;
      const spaceAbove = rect.top - viewportTop - 12;
      const openUpward = spaceBelow < 240 && spaceAbove > spaceBelow;
      const maxHeight = openUpward
        ? Math.min(280, Math.max(140, spaceAbove))
        : Math.min(280, Math.max(140, spaceBelow));

      const minPopWidth = type === "bond" ? 280 : 200;
      const popWidth = Math.min(vw - 16, Math.max(rect.width, minPopWidth));
      const clampedLeft = Math.max(8, Math.min(rect.left, vw - popWidth - 8));

      setDropdownPos(
        openUpward
          ? {
              bottom: window.innerHeight - rect.top + 4,
              left: clampedLeft,
              width: popWidth,
              maxHeight,
              openUpward: true,
            }
          : {
              top: rect.bottom + 4,
              left: clampedLeft,
              width: popWidth,
              maxHeight,
              openUpward: false,
            }
      );
    }
  }, [type]);

  useEffect(() => {
    if (isOpen) {
      updatePosition();
      const onScroll = () => updatePosition();
      window.addEventListener("scroll", onScroll, true);
      window.addEventListener("resize", onScroll);
      window.visualViewport?.addEventListener("resize", onScroll);
      window.visualViewport?.addEventListener("scroll", onScroll);
      return () => {
        window.removeEventListener("scroll", onScroll, true);
        window.removeEventListener("resize", onScroll);
        window.visualViewport?.removeEventListener("resize", onScroll);
        window.visualViewport?.removeEventListener("scroll", onScroll);
      };
    }
  }, [isOpen, updatePosition]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        dropdownRef.current &&
        !dropdownRef.current.contains(target)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredCharacters = useMemo(() => {
    if (type !== "character") return [];
    if (!query.trim()) return characters.slice(0, 10);
    return characters.filter((c) => matchesVietnameseSearch(c.name, query)).slice(0, 12);
  }, [type, query, characters]);

  const filteredBonds = useMemo(() => {
    if (type !== "bond") return [];
    if (!query.trim()) return bonds.slice(0, 12);
    return bonds
      .filter(
        (b) =>
          matchesVietnameseSearch(b.name, query) ||
          matchesVietnameseSearch(b.name_vi, query)
      )
      .slice(0, 15);
  }, [type, query, bonds]);

  const dropdownElement =
    isOpen && mounted
      ? createPortal(
          <div
            ref={dropdownRef}
            style={{
              position: "fixed",
              ...(dropdownPos.openUpward
                ? { bottom: dropdownPos.bottom }
                : { top: dropdownPos.top }),
              left: dropdownPos.left,
              width: dropdownPos.width,
              maxHeight: dropdownPos.maxHeight,
              zIndex: 99999,
            }}
            className="overflow-y-auto overscroll-contain bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl py-1 text-xs scrollbar-thin animate-in fade-in zoom-in-95 duration-100"
          >
            {type === "character" ? (
              filteredCharacters.length > 0 ? (
                filteredCharacters.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setQuery(c.name);
                      onChange(c.name);
                      setIsOpen(false);
                    }}
                    className="w-full px-2.5 py-1.5 flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-slate-800 text-left transition-colors"
                  >
                    {c.avatarUrl ? (
                      <img
                        src={c.avatarUrl}
                        alt={c.name}
                        className="w-5 h-5 rounded-full object-cover shrink-0"
                      />
                    ) : (
                      <div className="w-5 h-5 rounded-full bg-slate-200 dark:bg-slate-700 text-[10px] flex items-center justify-center font-bold">
                        {c.name.slice(0, 1)}
                      </div>
                    )}
                    <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {c.name}
                    </span>
                  </button>
                ))
              ) : (
                <div className="px-3 py-2 text-slate-400 text-[11px] italic">
                  Không tìm thấy tướng
                </div>
              )
            ) : filteredBonds.length > 0 ? (
              filteredBonds.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    const displayName = b.name_vi ? `${b.name} (${b.name_vi})` : b.name;
                    setQuery(displayName);
                    onChange(b.id);
                    setIsOpen(false);
                  }}
                  className="w-full px-2.5 py-1.5 flex items-center gap-2 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-left transition-colors border-b border-slate-100/60 dark:border-slate-800/40 last:border-b-0"
                >
                  {hideNsfwBonds ? (
                    <div className="w-5 h-5 rounded bg-slate-100 dark:bg-slate-800 border border-amber-500/40 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                      <Shield size={11} />
                    </div>
                  ) : b.thumbnail_url ? (
                    <img
                      src={b.thumbnail_url}
                      alt={b.name}
                      className="w-5 h-5 rounded object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-5 h-5 rounded bg-amber-950 text-amber-300 text-[10px] flex items-center justify-center font-bold shrink-0">
                      {b.name.slice(0, 1)}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {b.name}
                    </div>
                    {b.name_vi && (
                      <div className="text-[10px] text-amber-600 dark:text-amber-400 truncate font-medium">
                        {b.name_vi}
                      </div>
                    )}
                  </div>
                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-400 shrink-0">
                    {b.class || "All"}
                  </span>
                </button>
              ))
            ) : (
              <div className="px-3 py-2 text-slate-400 text-[11px] italic">
                Không tìm thấy Bond
              </div>
            )}
          </div>,
          document.body
        )
      : null;

  return (
    <div ref={containerRef} className="relative w-full">
      <input
        ref={inputRef}
        type="text"
        enterKeyHint="search"
        placeholder={placeholder}
        className={className}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          onChange(e.target.value);
          setIsOpen(true);
        }}
        onFocus={() => {
          updatePosition();
          setIsOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setIsOpen(false);
            e.currentTarget.blur();
          } else if (e.key === "Enter") {
            e.preventDefault();
            setIsOpen(false);
            e.currentTarget.blur();
          } else if (onKeyDown) {
            onKeyDown(e);
          }
        }}
      />
      {dropdownElement}
    </div>
  );
}

/* =========================================================================
   COMPONENT: MobileBondPickerModal (Modal chọn Bond riêng cho Mobile < md)
   ========================================================================= */
interface MobileBondPickerModalProps {
  isOpen: boolean;
  enemyName: string;
  enemyClass?: string;
  selectedBond: string;
  bonds: MasterBondRecord[];
  hideNsfwBonds: boolean;
  isVi: boolean;
  onSelect: (bondId: string) => void;
  onClose: () => void;
}

function MobileBondPickerModal({
  isOpen,
  enemyName,
  enemyClass,
  selectedBond,
  bonds,
  hideNsfwBonds,
  isVi,
  onSelect,
  onClose,
}: MobileBondPickerModalProps) {
  const [search, setSearch] = useState("");
  const [viewportHeight, setViewportHeight] = useState<number>(
    typeof window !== "undefined" ? window.visualViewport?.height ?? window.innerHeight : 700
  );
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSearch("");
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const updateVh = () => {
      setViewportHeight(window.visualViewport?.height ?? window.innerHeight);
    };
    updateVh();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };

    window.addEventListener("resize", updateVh);
    window.visualViewport?.addEventListener("resize", updateVh);
    window.visualViewport?.addEventListener("scroll", updateVh);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("resize", updateVh);
      window.visualViewport?.removeEventListener("resize", updateVh);
      window.visualViewport?.removeEventListener("scroll", updateVh);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  const filteredBonds = useMemo(() => {
    const q = search.trim();
    if (!q) return bonds;
    return bonds.filter(
      (b) =>
        matchesVietnameseSearch(b.name, q) ||
        matchesVietnameseSearch(b.name_vi, q)
    );
  }, [bonds, search]);

  if (!isOpen || typeof document === "undefined") return null;

  const maxModalHeight = Math.max(260, viewportHeight - 24);

  return createPortal(
    <div
      className="fixed inset-0 z-[100] bg-slate-950/60 backdrop-blur-[2px] flex items-start justify-center pt-3 px-3 md:hidden"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={isVi ? `Chọn Bond cho ${enemyName}` : `Select Bond for ${enemyName}`}
    >
      <div
        className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl flex flex-col overflow-hidden"
        style={{ maxHeight: maxModalHeight }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
              {isVi ? "Bond cho" : "Bond for"} {enemyName}
              {enemyClass && (
                <span className="text-slate-400 dark:text-slate-500 font-semibold">
                  {" "}• {enemyClass}
                </span>
              )}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition shrink-0"
            aria-label={isVi ? "Đóng" : "Close"}
          >
            <X size={18} />
          </button>
        </div>

        {/* Search Input */}
        <div className="p-2.5 border-b border-slate-200 dark:border-slate-800 shrink-0 space-y-2">
          <div className="relative">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              ref={inputRef}
              type="text"
              enterKeyHint="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  e.currentTarget.blur();
                }
              }}
              placeholder={
                isVi ? "Tìm Bond (EN / Tiếng Việt)..." : "Search Bond (EN / VI)..."
              }
              className="w-full min-h-[38px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-8 py-1.5 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                aria-label={isVi ? "Xóa tìm kiếm" : "Clear search"}
              >
                <X size={14} />
              </button>
            )}
          </div>

          {selectedBond && (
            <button
              type="button"
              onClick={() => {
                onSelect("");
                onClose();
              }}
              className="w-full min-h-[34px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/15 text-rose-600 dark:text-rose-300 text-xs font-semibold transition"
            >
              <X size={14} />
              <span>{isVi ? "Bỏ chọn Bond" : "Clear selected Bond"}</span>
            </button>
          )}
        </div>

        {/* Scrollable List */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-slate-100 dark:divide-slate-800/80">
          {filteredBonds.length === 0 ? (
            <div className="py-8 px-4 text-center text-xs text-slate-400 italic">
              {isVi ? "Không tìm thấy Bond phù hợp" : "No matching Bonds found"}
            </div>
          ) : (
            filteredBonds.map((b) => {
              const isSelected = selectedBond === b.id || selectedBond === b.name;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    onSelect(b.id);
                    onClose();
                  }}
                  className={`w-full min-h-[48px] px-3 py-2 flex items-center gap-2.5 text-left transition-colors ${
                    isSelected
                      ? "bg-cyan-50/80 dark:bg-cyan-950/40"
                      : "hover:bg-slate-50 dark:hover:bg-slate-800/70"
                  }`}
                >
                  {hideNsfwBonds ? (
                    <div className="w-9 h-9 rounded-md bg-slate-100 dark:bg-slate-800 border border-amber-500/40 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                      <Shield size={16} />
                    </div>
                  ) : b.thumbnail_url ? (
                    <img
                      src={b.thumbnail_url}
                      alt={b.name}
                      loading="lazy"
                      className="w-9 h-9 rounded-md object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-md bg-amber-950 text-amber-300 text-xs flex items-center justify-center font-bold shrink-0">
                      {b.name.slice(0, 1)}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                      {b.name}
                    </div>
                    {b.name_vi && (
                      <div className="text-[11px] text-amber-600 dark:text-amber-400 truncate font-medium">
                        {b.name_vi}
                      </div>
                    )}
                  </div>

                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0 font-medium">
                    {b.class || "All"}
                  </span>
                  {isSelected && (
                    <Check size={15} className="text-cyan-600 dark:text-cyan-400 shrink-0" />
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

/* =========================================================================
   COMPONENT: TowerCard
   ========================================================================= */
interface TowerCardProps {
  tower: { id: TowerId; name: string; nameEn: string; shortName: string; shortNameEn: string };
  data: TowerData;
  isCollapsed: boolean;
  currentUser: User | null;
  characters: { id: string; name: string; avatarUrl?: string; role?: string }[];
  bonds: MasterBondRecord[];
  telemetryStats: Record<string, CharacterTelemetryStats>;
  dispatchRoundTarget?: { tower: TowerId; round: "top" | "bottom"; seq: number } | null;
  onUpdate: (updated: TowerData) => void;
  onToggleCollapse: () => void;
  onClose: () => void;
  showToast: (msg: string, type?: "success" | "error") => void;
  onRefreshTelemetry: () => void;
}

function TowerCard({
  tower,
  data,
  isCollapsed,
  currentUser,
  characters,
  bonds,
  telemetryStats,
  dispatchRoundTarget,
  onUpdate,
  onToggleCollapse,
  onClose,
  showToast,
  onRefreshTelemetry,
}: TowerCardProps) {
  const { language, t, hideNsfwBonds } = useLanguage();
  const isVi = language === "vi";
  const towerLabel = isVi ? tower.name : tower.nameEn;
  const [isCalculating, setIsCalculating] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [isSavingTelemetry, setIsSavingTelemetry] = useState(false);
  const [isTopRoundCollapsed, setIsTopRoundCollapsed] = useState(false);
  const [isBottomRoundCollapsed, setIsBottomRoundCollapsed] = useState(false);
  const [activeMobileRound, setActiveMobileRound] = useState<"top" | "bottom">("top");
  const [mobileBondTarget, setMobileBondTarget] = useState<{
    round: "top" | "bottom";
    index: number;
    enemyName: string;
  } | null>(null);

  useEffect(() => {
    if (dispatchRoundTarget && dispatchRoundTarget.tower === tower.id) {
      setActiveMobileRound(dispatchRoundTarget.round);
    }
  }, [dispatchRoundTarget, tower.id]);

  // Lọc danh sách Bond theo Class của tướng
  const getCompatibleBonds = useCallback(
    (charName: string) => {
      if (!charName) return bonds;
      const char = characters.find(
        (c) => c.name.trim().toLowerCase() === charName.trim().toLowerCase()
      );
      if (!char || !char.role) return bonds;
      const targetRole = char.role.toLowerCase();
      return bonds.filter((b) => {
        const bClass = (b.class || "").toLowerCase();
        return bClass === targetRole || bClass === "any";
      });
    },
    [bonds, characters]
  );

  // Kiểm tra xem bond đã chọn có tương thích với tướng mới không
  const isBondCompatibleWithChar = useCallback(
    (bondVal: string, charName: string) => {
      if (!bondVal || !charName) return true;
      const bondObj = bonds.find((b) => b.id === bondVal || b.name === bondVal);
      if (!bondObj) return true;
      const char = characters.find(
        (c) => c.name.trim().toLowerCase() === charName.trim().toLowerCase()
      );
      if (!char || !char.role) return true;
      const targetRole = char.role.toLowerCase();
      const bClass = (bondObj.class || "").toLowerCase();
      return bClass === targetRole || bClass === "any";
    },
    [bonds, characters]
  );

  // 1. Tính toán Monte Carlo
  const handleCalculate = () => {
    setIsCalculating(true);
    setTimeout(() => {
      const validTopAllies = data.topAllies
        .map((a) => ({
          ...a,
          start: a.start.trim() === "" ? 0 : Number(a.start),
          end: a.end.trim() === "" ? 100 : Number(a.end),
          speed: Number(a.speed),
        }))
        .filter((a) => a.end > 0 && a.speed > 0);
      const validTopEnemies = data.topEnemies
        .map((e) => ({
          ...e,
          start: e.start.trim() === "" ? 0 : Number(e.start),
          end: Number(e.end),
        }))
        .filter((e) => e.end > 0);
      const validBottomAllies = data.bottomAllies
        .map((a) => ({
          ...a,
          start: a.start.trim() === "" ? 0 : Number(a.start),
          end: a.end.trim() === "" ? 100 : Number(a.end),
          speed: Number(a.speed),
        }))
        .filter((a) => a.end > 0 && a.speed > 0);
      const validBottomEnemies = data.bottomEnemies
        .map((e) => ({
          ...e,
          start: e.start.trim() === "" ? 0 : Number(e.start),
          end: Number(e.end),
        }))
        .filter((e) => e.end > 0);

      let topRes: any[] = [];
      let botRes: any[] = [];
      let hasData = false;

      if (validTopAllies.length > 0 && validTopEnemies.length > 0) {
        topRes = computeSpeed(validTopAllies, validTopEnemies, 1000000);
        hasData = true;
      }
      if (validBottomAllies.length > 0 && validBottomEnemies.length > 0) {
        botRes = computeSpeed(validBottomAllies, validBottomEnemies, 1000000);
        hasData = true;
      }

      onUpdate({
        ...data,
        topResults: topRes,
        bottomResults: botRes,
      });

      if (!hasData) {
        showToast(
          isVi
            ? `Vui lòng nhập đủ Tốc độ và Ag chính cho ít nhất 1 team của ${towerLabel}!`
            : `Please enter Speed and Main Ag for at least 1 team in ${towerLabel}!`,
          "error"
        );
      } else {
        showToast(
          isVi
            ? `Đã tính toán xong kết quả cho ${towerLabel}!`
            : `Calculated speed predictions for ${towerLabel}!`
        );
      }
      setIsCalculating(false);
    }, 50);
  };

  // 2. Xóa nhập liệu
  const handleClear = () => {
    onUpdate({
      topAllies: getInitialAllies(),
      bottomAllies: getInitialAllies(),
      topEnemies: getInitialEnemies(),
      bottomEnemies: getInitialEnemies(),
      topExtras: getInitialExtras(),
      bottomExtras: getInitialExtras(),
      topResults: [],
      bottomResults: [],
    });
    showToast(
      isVi ? `Đã xóa trắng dữ liệu nhập của ${towerLabel}` : `Cleared all inputs in ${towerLabel}`
    );
  };

  // 3. Sao chép bảng kết quả
  const handleCopyTable = () => {
    if (data.topResults.length === 0 && data.bottomResults.length === 0) {
      showToast(
        isVi ? "Chưa có kết quả tính toán để sao chép!" : "No calculation results to copy yet!",
        "error"
      );
      return;
    }

    const lines: string[] = [
      isVi
        ? `=== KẾT QUẢ TÍNH TỐC ĐỘ GVG: ${towerLabel.toUpperCase()} ===`
        : `=== GVG SPEED PREDICTION: ${towerLabel.toUpperCase()} ===`,
    ];

    if (data.topResults.length > 0) {
      lines.push(isVi ? "\n[TEAM TRÊN]" : "\n[TOP TEAM]");
      lines.push(
        isVi
          ? "Tướng\tMin\tMax\tTB\tDự đoán\tChắc chắn đi trước\tBond\tHP\tMiễn dịch"
          : "Hero\tMin\tMax\tAvg\tPredicted\tGuaranteed 1st\tBond\tHP\tImmunity"
      );
      data.topResults.forEach((r, idx) => {
        const extra = data.topExtras[idx] || { bond: "", hp: "", hasImmunity: false };
        const bondObj = bonds.find((b) => b.id === extra.bond || b.name === extra.bond);
        const bondStr = bondObj ? (bondObj.name_vi ? `${bondObj.name} (${bondObj.name_vi})` : bondObj.name) : (extra.bond || "-");
        lines.push(
          `${r.enemy}\t${r.min.toFixed(1)}\t${r.max.toFixed(1)}\t${r.mean.toFixed(1)}\t${r.mode.toFixed(0)}\t${r.allyMin.toFixed(1)}\t${bondStr}\t${extra.hp || "-"}\t${extra.hasImmunity ? (isVi ? "Có" : "Yes") : (isVi ? "Không" : "No")}`
        );
      });
    }

    if (data.bottomResults.length > 0) {
      lines.push(isVi ? "\n[TEAM DƯỚI]" : "\n[BOTTOM TEAM]");
      lines.push(
        isVi
          ? "Tướng\tMin\tMax\tTB\tDự đoán\tChắc chắn đi trước\tBond\tHP\tMiễn dịch"
          : "Hero\tMin\tMax\tAvg\tPredicted\tGuaranteed 1st\tBond\tHP\tImmunity"
      );
      data.bottomResults.forEach((r, idx) => {
        const extra = data.bottomExtras[idx] || { bond: "", hp: "", hasImmunity: false };
        const bondObj = bonds.find((b) => b.id === extra.bond || b.name === extra.bond);
        const bondStr = bondObj ? (bondObj.name_vi ? `${bondObj.name} (${bondObj.name_vi})` : bondObj.name) : (extra.bond || "-");
        lines.push(
          `${r.enemy}\t${r.min.toFixed(1)}\t${r.max.toFixed(1)}\t${r.mean.toFixed(1)}\t${r.mode.toFixed(0)}\t${r.allyMin.toFixed(1)}\t${bondStr}\t${extra.hp || "-"}\t${extra.hasImmunity ? (isVi ? "Có" : "Yes") : (isVi ? "Không" : "No")}`
        );
      });
    }

    navigator.clipboard
      .writeText(lines.join("\n"))
      .then(() => {
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 1500);
        showToast(
          isVi
            ? `Đã sao chép bảng kết quả của ${towerLabel}!`
            : `Copied results table for ${towerLabel}!`
        );
      })
      .catch(() =>
        showToast(isVi ? "Lỗi khi sao chép vào bộ nhớ tạm" : "Failed to copy to clipboard", "error")
      );
  };

  // 4. Lưu chỉ số thực chiến lên Supabase
  const handleSaveTelemetry = async () => {
    if (!currentUser) {
      showToast(
        isVi ? "Vui lòng đăng nhập để lưu chỉ số thực chiến!" : "Please sign in to save telemetry!",
        "error"
      );
      return;
    }

    const records: CharacterTelemetryRecord[] = [];

    // Duyệt Team trên
    data.topResults.forEach((r, idx) => {
      const extra = data.topExtras[idx] || { bond: "", hp: "", hasImmunity: false };
      const spd = Number(r.mode);
      if (r.enemy && spd > 0) {
        records.push({
          character_name: r.enemy,
          speed: Math.round(spd),
          bond_id: extra.bond.trim() || null,
          hp: extra.hp.trim() || null,
          has_immunity: !!extra.hasImmunity,
          author_id: currentUser.id,
        });
      }
    });

    // Duyệt Team dưới
    data.bottomResults.forEach((r, idx) => {
      const extra = data.bottomExtras[idx] || { bond: "", hp: "", hasImmunity: false };
      const spd = Number(r.mode);
      if (r.enemy && spd > 0) {
        records.push({
          character_name: r.enemy,
          speed: Math.round(spd),
          bond_id: extra.bond.trim() || null,
          hp: extra.hp.trim() || null,
          has_immunity: !!extra.hasImmunity,
          author_id: currentUser.id,
        });
      }
    });

    if (records.length === 0) {
      showToast(
        isVi
          ? "Chưa có kết quả tốc độ hợp lệ của Phe địch để lưu!"
          : "No valid Enemy speed results to save yet!",
        "error"
      );
      return;
    }

    setIsSavingTelemetry(true);
    try {
      const { count, error } = await saveCharacterTelemetry(records);
      if (error) throw error;
      showToast(
        isVi
          ? `Đã lưu ${count} chỉ số thực chiến từ ${towerLabel} lên máy chủ!`
          : `Saved ${count} telemetry records from ${towerLabel}!`
      );
      onRefreshTelemetry();
    } catch (err: any) {
      const msg =
        err?.code === "42501"
          ? isVi
            ? "Chỉ thành viên Contributor trở lên mới được tải chỉ số thực chiến lên máy chủ!"
            : "Only Contributors or Admins can upload telemetry to the server!"
          : err?.message || (isVi ? "Lỗi lưu chỉ số thực chiến" : "Error saving telemetry");
      showToast(msg, "error");
    } finally {
      setIsSavingTelemetry(false);
    }
  };

  const topHasData = hasRoundData(data.topAllies, data.topEnemies, data.topResults);
  const bottomHasData = hasRoundData(data.bottomAllies, data.bottomEnemies, data.bottomResults);

  return (
    <div className="bg-transparent md:bg-white dark:md:bg-slate-900 rounded-none md:rounded-xl border-0 md:border md:border-slate-200 dark:md:border-slate-800 p-0 md:p-4 mb-4 transition-colors duration-150">
      {/* HEADER THÁP MOBILE (< md): gọn 1 hàng, bỏ trùng lặp nút */}
      <div className="flex md:hidden items-center justify-between gap-2 mb-2.5 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-1 h-4 bg-cyan-500 rounded-full shrink-0"></div>
          <h2 className="text-[15px] font-bold text-[#1e3a8a] dark:text-cyan-400 m-0 truncate">
            {towerLabel}
          </h2>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleCopyTable}
            className={`min-h-[32px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition whitespace-nowrap ${
              isCopied
                ? "bg-emerald-500 text-white border-emerald-500"
                : "bg-white hover:bg-slate-50 text-slate-700 border-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 dark:border-slate-700"
            }`}
          >
            {isCopied ? <Check size={13} /> : <Copy size={13} />}
            <span>{isCopied ? (isVi ? "Đã chép" : "Copied") : t("gvg_copy_table", "Copy bảng")}</span>
          </button>

          <button
            type="button"
            onClick={handleClear}
            className="min-h-[32px] inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-300 border border-rose-500/30 transition whitespace-nowrap"
          >
            {t("gvg_clear", "Xóa nhập")}
          </button>
        </div>
      </div>

      {/* HEADER THÁP DESKTOP (>= md): giữ đầy đủ nút thao tác */}
      <div className="hidden md:flex items-center justify-between gap-2.5 mb-3 pb-2.5 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <div className="w-1.5 h-5 bg-cyan-500 rounded-full"></div>
          <h2 className="text-[17px] font-bold text-[#1e3a8a] dark:text-cyan-400 m-0">
            {towerLabel}
          </h2>
          {isCollapsed && (
            <span className="text-[11px] text-slate-400 italic">
              ({t("gvg_collapse", "Đang thu gọn")})
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyTable}
            className={`min-h-[38px] flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold border transition whitespace-nowrap ${
              isCopied
                ? "bg-emerald-500 text-white border-emerald-500"
                : "bg-slate-100 hover:bg-slate-200 text-[#334155] border-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 dark:border-slate-700"
            }`}
          >
            {isCopied ? <Check size={14} /> : <Copy size={14} />}
            <span>{isCopied ? t("codes_copied", "✓ Đã chép") : t("gvg_copy_table", "Copy bảng")}</span>
          </button>

          <button
            type="button"
            onClick={handleClear}
            className="min-h-[38px] flex items-center justify-center bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/30 px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap"
          >
            {t("gvg_clear", "Xóa nhập")}
          </button>

          <button
            type="button"
            onClick={onToggleCollapse}
            className="min-h-[38px] flex items-center justify-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 px-3 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap"
            title={isCollapsed ? t("gvg_expand", "Mở rộng") : t("gvg_collapse", "Thu gọn")}
          >
            {isCollapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
            <span>{isCollapsed ? t("gvg_expand", "Mở rộng") : t("gvg_collapse", "Thu gọn")}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
            title={isVi ? "Đóng tháp này" : "Close tower"}
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* THÂN BẢNG NHẬP LIỆU THEO TỪNG VÒNG & KẾT QUẢ */}
      <div className={isCollapsed ? "block md:hidden" : "block"}>
      {(() => {
        const renderRoundSection = (round: "top" | "bottom") => {
          const isTop = round === "top";
          const roundTitle = isTop
            ? t("gvg_team_top", "Team trên")
            : t("gvg_team_bottom", "Team dưới");
          const roundCollapsed = isTop ? isTopRoundCollapsed : isBottomRoundCollapsed;
          const toggleRoundCollapse = () =>
            isTop
              ? setIsTopRoundCollapsed((v) => !v)
              : setIsBottomRoundCollapsed((v) => !v);

          const allies = isTop ? data.topAllies : data.bottomAllies;
          const enemies = isTop ? data.topEnemies : data.bottomEnemies;
          const extras = isTop ? data.topExtras : data.bottomExtras;

          const updateAllies = (nextAllies: AllyRow[]) =>
            onUpdate(isTop ? { ...data, topAllies: nextAllies } : { ...data, bottomAllies: nextAllies });

          const updateEnemiesAndExtras = (nextEnemies: EnemyRow[], nextExtras?: ExtraRow[]) =>
            onUpdate(
              isTop
                ? { ...data, topEnemies: nextEnemies, ...(nextExtras ? { topExtras: nextExtras } : {}) }
                : { ...data, bottomEnemies: nextEnemies, ...(nextExtras ? { bottomExtras: nextExtras } : {}) }
            );

          return (
            <div
              key={round}
              className={`${round === activeMobileRound ? "block" : "hidden md:block"} ${!isTop ? "md:pt-3 md:border-t md:border-slate-200 dark:md:border-slate-800" : ""} space-y-2.5 md:space-y-3`}
            >
              {/* Header Vòng (chỉ hiện trên Desktop; Mobile dùng tab gạt Team trên | Team dưới) */}
              <div className="hidden md:flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800/80">
                <div className="flex items-center gap-2">
                  <span
                    className={`text-[12px] font-extrabold px-2.5 py-0.5 rounded-md border ${
                      isTop
                        ? "text-[#1d4ed8] bg-[#dbeafe] border-blue-200 dark:text-cyan-300 dark:bg-cyan-950/70 dark:border-cyan-800/50"
                        : "text-indigo-700 bg-indigo-100 border-indigo-200 dark:text-indigo-300 dark:bg-indigo-950/70 dark:border-indigo-800/50"
                    }`}
                  >
                    {roundTitle}
                  </span>
                  {roundCollapsed && (
                    <span className="text-[11px] text-slate-400 italic">
                      ({allies.filter((a) => a.name).length} vs {enemies.filter((e) => e.name).length})
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={toggleRoundCollapse}
                  className="min-h-[32px] inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
                >
                  {roundCollapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                  <span>
                    {roundCollapsed ? t("gvg_expand", "Mở rộng") : t("gvg_collapse", "Thu gọn")}
                  </span>
                </button>
              </div>

              <div className={roundCollapsed ? "block md:hidden" : "block"}>
                <div className="grid grid-cols-1 lg:grid-cols-[0.95fr_1.05fr] gap-3 md:gap-4 items-start">
                  {/* Phe mình của vòng */}
                  <div className="flex flex-col min-w-0">
                    <div className="flex justify-between items-center mb-1.5 md:mb-2">
                      <span className="text-[11.5px] md:text-[12px] font-extrabold text-[#1d4ed8] bg-[#dbeafe] dark:text-cyan-300 dark:bg-cyan-950/70 dark:border dark:border-cyan-800/50 px-2 py-0.5 rounded-md">
                        {t("gvg_my_team", "Phe mình")}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateAllies([...allies, { name: "", start: "", end: "", speed: "" }])
                        }
                        className="min-h-[28px] md:min-h-[32px] text-[#334155] bg-[#e5e7eb] hover:bg-gray-300 dark:text-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 px-2 py-0.5 md:px-2.5 md:py-1 rounded-md text-[11px] font-bold flex items-center gap-1"
                      >
                        <Plus size={12} /> {isVi ? "Dòng" : "Row"}
                      </button>
                    </div>

                    <div className="divide-y divide-slate-100 dark:divide-slate-800/60 sm:divide-y-0">
                      {allies.map((ally, idx) => (
                        <div
                          key={`${round}-ally-${idx}`}
                          className="grid grid-cols-12 sm:grid-cols-[1.55fr_0.85fr_0.85fr_0.85fr_36px] gap-1.5 py-1.5 sm:py-0 sm:mb-1.5 items-end"
                        >
                        <div className="col-span-10 sm:col-span-1 order-1">
                          <label className={`${idx === 0 ? "block" : "hidden"} text-[#64748b] dark:text-slate-400 text-[10.5px] sm:text-[11.5px] mb-[2px] sm:mb-[3px]`}>
                            {t("gvg_name", "Tên")}
                          </label>
                          <SearchableSelectInput
                            type="character"
                            characters={characters}
                            bonds={bonds}
                            value={ally.name}
                            placeholder={t("gvg_name", "Tên")}
                            className="w-full min-h-[34px] sm:min-h-[38px] border border-[#d5dde8] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-lg px-2 py-1 sm:py-[7px] text-[13px] sm:text-[13.5px] outline-none focus:border-[#60a5fa] dark:focus:border-cyan-400 focus:ring-2 focus:ring-blue-100 dark:focus:ring-cyan-950/50 transition"
                            onChange={(val) => {
                              const newArr = [...allies];
                              newArr[idx] = { ...newArr[idx], name: val };
                              updateAllies(newArr);
                            }}
                            onKeyDown={handleEnterKey}
                          />
                        </div>

                        <div className="col-span-4 sm:col-span-1 order-3 sm:order-2">
                          <label className={`${idx === 0 ? "block" : "hidden"} text-[#64748b] dark:text-slate-400 text-[10.5px] sm:text-[11.5px] mb-[2px] sm:mb-[3px]`}>
                            {t("gvg_speed", "Tốc độ")}
                          </label>
                          <input
                            onKeyDown={handleEnterKey}
                            type="number"
                            inputMode="decimal"
                            enterKeyHint="done"
                            placeholder={isVi ? "VD: 135" : "e.g. 135"}
                            className="w-full min-h-[34px] sm:min-h-[38px] border border-[#d5dde8] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-lg px-2 py-1 sm:py-[7px] text-[13px] sm:text-[13.5px] outline-none focus:border-[#60a5fa] dark:focus:border-cyan-400 focus:ring-2 focus:ring-blue-100 dark:focus:ring-cyan-950/50 transition"
                            value={ally.speed}
                            onChange={(e) => {
                              const newArr = [...allies];
                              newArr[idx] = { ...newArr[idx], speed: e.target.value };
                              updateAllies(newArr);
                            }}
                          />
                        </div>

                        <div className="col-span-4 sm:col-span-1 order-4 sm:order-3">
                          <label className={`${idx === 0 ? "block" : "hidden"} text-[#64748b] dark:text-slate-400 text-[10.5px] sm:text-[11.5px] mb-[2px] sm:mb-[3px] whitespace-nowrap`}>
                            {t("gvg_ag_bonus", "%Ag bonus")}
                          </label>
                          <input
                            onKeyDown={handleEnterKey}
                            type="number"
                            inputMode="decimal"
                            enterKeyHint="done"
                            min="0"
                            max="5"
                            placeholder="0~5"
                            className="w-full min-h-[34px] sm:min-h-[38px] border border-[#d5dde8] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-lg px-2 py-1 sm:py-[7px] text-[13px] sm:text-[13.5px] outline-none focus:border-[#60a5fa] dark:focus:border-cyan-400 focus:ring-2 focus:ring-blue-100 dark:focus:ring-cyan-950/50 transition"
                            value={ally.start}
                            onChange={(e) => {
                              const newArr = [...allies];
                              newArr[idx] = { ...newArr[idx], start: clampAg(e.target.value) };
                              updateAllies(newArr);
                            }}
                          />
                        </div>

                        <div className="col-span-4 sm:col-span-1 order-5 sm:order-4">
                          <label className={`${idx === 0 ? "block" : "hidden"} text-[#64748b] dark:text-slate-400 text-[10.5px] sm:text-[11.5px] mb-[2px] sm:mb-[3px] whitespace-nowrap`}>
                            {t("gvg_ag_main", "Ag chính")}
                          </label>
                          <input
                            onKeyDown={handleEnterKey}
                            type="number"
                            inputMode="decimal"
                            enterKeyHint="done"
                            placeholder="100"
                            className="w-full min-h-[34px] sm:min-h-[38px] border border-[#d5dde8] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-lg px-2 py-1 sm:py-[7px] text-[13px] sm:text-[13.5px] outline-none focus:border-[#60a5fa] dark:focus:border-cyan-400 focus:ring-2 focus:ring-blue-100 dark:focus:ring-cyan-950/50 transition"
                            value={ally.end}
                            onChange={(e) => {
                              const newArr = [...allies];
                              newArr[idx] = { ...newArr[idx], end: e.target.value };
                              updateAllies(newArr);
                            }}
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => updateAllies(allies.filter((_, i) => i !== idx))}
                          className="col-span-2 sm:col-span-1 order-2 sm:order-5 justify-self-end sm:justify-self-auto bg-slate-100 hover:bg-rose-500/15 text-slate-400 hover:text-rose-600 dark:bg-slate-800/80 dark:hover:bg-rose-950/60 dark:text-slate-400 dark:hover:text-rose-300 border border-slate-200/80 dark:border-slate-700/80 h-8 w-8 sm:h-[36px] sm:w-[36px] flex items-center justify-center rounded-lg transition"
                          title={isVi ? "Xóa dòng" : "Remove row"}
                        >
                          <X size={15} />
                        </button>
                      </div>
                    ))}
                    </div>
                  </div>

                  {/* Phe địch của vòng */}
                  <div className="flex flex-col min-w-0 pt-2.5 border-t border-slate-200/80 dark:border-slate-800 lg:border-t-0 lg:pt-0">
                    <div className="flex justify-between items-center mb-1.5 md:mb-2">
                      <span className="text-[11.5px] md:text-[12px] font-extrabold text-[#b91c1c] bg-[#fee2e2] dark:text-rose-300 dark:bg-rose-950/70 dark:border dark:border-rose-900/50 px-2 py-0.5 rounded-md">
                        {t("gvg_enemy_team", "Phe địch")}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateEnemiesAndExtras(
                            [...enemies, { name: "", start: "", end: "" }],
                            [...extras, { bond: "", hp: "", hasImmunity: false }]
                          )
                        }
                        className="min-h-[28px] md:min-h-[32px] text-[#334155] bg-[#e5e7eb] hover:bg-gray-300 dark:text-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 px-2 py-0.5 md:px-2.5 md:py-1 rounded-md text-[11px] font-bold flex items-center gap-1"
                      >
                        <Plus size={12} /> {isVi ? "Dòng" : "Row"}
                      </button>
                    </div>

                    <div className="divide-y divide-slate-100 dark:divide-slate-800/60 sm:divide-y-0">
                    {enemies.map((enemy, idx) => (
                      <div key={`${round}-enemy-${idx}`} className="py-1.5 sm:py-0 sm:mb-1.5">
                        <div className="grid grid-cols-12 sm:grid-cols-[1.5fr_1fr_1fr_36px] gap-1.5 items-end">
                          <div className="col-span-10 sm:col-span-1 order-1">
                            <label className={`${idx === 0 ? "block" : "hidden"} text-[#64748b] dark:text-slate-400 text-[10.5px] sm:text-[11.5px] mb-[2px] sm:mb-[3px]`}>
                              {t("gvg_name", "Tên")}
                            </label>
                            <SearchableSelectInput
                              type="character"
                              characters={characters}
                              bonds={bonds}
                              value={enemy.name}
                              placeholder={isVi ? "Tên địch" : "Enemy hero"}
                              className="w-full min-h-[34px] sm:min-h-[38px] border border-[#d5dde8] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-lg px-2 py-1 sm:py-[7px] text-[13px] sm:text-[13.5px] outline-none focus:border-[#60a5fa] dark:focus:border-cyan-400 focus:ring-2 focus:ring-blue-100 dark:focus:ring-cyan-950/50 transition"
                              onChange={(val) => {
                                const newArr = [...enemies];
                                newArr[idx] = { ...newArr[idx], name: val };
                                const newExtras = [...extras];
                                if (newExtras[idx]?.bond && !isBondCompatibleWithChar(newExtras[idx].bond, val)) {
                                  newExtras[idx] = { ...newExtras[idx], bond: "" };
                                }
                                updateEnemiesAndExtras(newArr, newExtras);
                              }}
                              onKeyDown={handleEnterKey}
                            />
                          </div>

                          <div className="col-span-6 sm:col-span-1 order-3 sm:order-2">
                            <label className={`${idx === 0 ? "block" : "hidden"} text-[#64748b] dark:text-slate-400 text-[10.5px] sm:text-[11.5px] mb-[2px] sm:mb-[3px] whitespace-nowrap`}>
                              {t("gvg_ag_bonus", "%Ag bonus")}
                            </label>
                            <input
                              onKeyDown={handleEnterKey}
                              type="number"
                              inputMode="decimal"
                              enterKeyHint="done"
                              min="0"
                              max="5"
                              placeholder="0~5"
                              className="w-full min-h-[34px] sm:min-h-[38px] border border-[#d5dde8] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-lg px-2 py-1 sm:py-[7px] text-[13px] sm:text-[13.5px] outline-none focus:border-[#60a5fa] dark:focus:border-cyan-400 focus:ring-2 focus:ring-blue-100 dark:focus:ring-cyan-950/50 transition"
                              value={enemy.start}
                              onChange={(e) => {
                                const newArr = [...enemies];
                                newArr[idx] = { ...newArr[idx], start: clampAg(e.target.value) };
                                updateEnemiesAndExtras(newArr);
                              }}
                            />
                          </div>

                          <div className="col-span-6 sm:col-span-1 order-4 sm:order-3">
                            <label className={`${idx === 0 ? "block" : "hidden"} text-[#64748b] dark:text-slate-400 text-[10.5px] sm:text-[11.5px] mb-[2px] sm:mb-[3px] whitespace-nowrap`}>
                              {t("gvg_ag_main", "Ag chính")}
                            </label>
                            <input
                              onKeyDown={handleEnterKey}
                              type="number"
                              inputMode="decimal"
                              enterKeyHint="done"
                              placeholder="100"
                              className="w-full min-h-[34px] sm:min-h-[38px] border border-[#d5dde8] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-lg px-2 py-1 sm:py-[7px] text-[13px] sm:text-[13.5px] outline-none focus:border-[#60a5fa] dark:focus:border-cyan-400 focus:ring-2 focus:ring-blue-100 dark:focus:ring-cyan-950/50 transition"
                              value={enemy.end}
                              onChange={(e) => {
                                const newArr = [...enemies];
                                newArr[idx] = { ...newArr[idx], end: e.target.value };
                                updateEnemiesAndExtras(newArr);
                              }}
                            />
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              updateEnemiesAndExtras(
                                enemies.filter((_, i) => i !== idx),
                                extras.filter((_, i) => i !== idx)
                              )
                            }
                            className="col-span-2 sm:col-span-1 order-2 sm:order-4 justify-self-end sm:justify-self-auto bg-slate-100 hover:bg-rose-500/15 text-slate-400 hover:text-rose-600 dark:bg-slate-800/80 dark:hover:bg-rose-950/60 dark:text-slate-400 dark:hover:text-rose-300 border border-slate-200/80 dark:border-slate-700/80 h-8 w-8 sm:h-[36px] sm:w-[36px] flex items-center justify-center rounded-lg transition"
                            title={isVi ? "Xóa dòng" : "Remove row"}
                          >
                            <X size={15} />
                          </button>
                        </div>
                      </div>
                    ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        };

        const renderDesktopResultRow = (r: any, i: number, round: "top" | "bottom") => {
          const isTop = round === "top";
          const extrasArr = isTop ? data.topExtras : data.bottomExtras;
          const extra = extrasArr[i] || { bond: "", hp: "", hasImmunity: false };
          const updateExtra = (nextExtra: ExtraRow) => {
            const nextArr = [...extrasArr];
            nextArr[i] = nextExtra;
            onUpdate(isTop ? { ...data, topExtras: nextArr } : { ...data, bottomExtras: nextArr });
          };

          return (
            <tr
              key={`${round}-res-${i}`}
              className="border-b border-[#e2e8f0] dark:border-slate-800 hover:bg-[#f8fbff] dark:hover:bg-slate-800/40 transition-colors"
            >
              <td className="p-1.5 text-left font-bold text-gray-800 dark:text-slate-200 break-words">
                {r.enemy}
              </td>
              <td className="p-1.5 text-gray-600 dark:text-slate-300">{r.min.toFixed(1)}</td>
              <td className="p-1.5 text-gray-600 dark:text-slate-300">{r.max.toFixed(1)}</td>
              <td className="p-1.5 text-gray-600 dark:text-slate-300">{r.mean.toFixed(1)}</td>
              <td className="p-1.5 bg-amber-500/10 dark:bg-amber-950/20">
                <span className="inline-block font-black text-[#9a3412] dark:text-amber-300 bg-[#fed7aa] dark:bg-amber-950/80 border border-[#fb923c] dark:border-amber-700/60 rounded-[8px] px-1.5 py-[3px] min-w-[42px] text-center">
                  {Number.isFinite(r.mode) ? r.mode.toFixed(0) : "NaN"}
                </span>
              </td>
              <td className="p-1.5 font-bold text-slate-700 dark:text-cyan-300">
                {r.allyMin.toFixed(1)}
              </td>
              <td className="p-1">
                <SearchableSelectInput
                  type="bond"
                  characters={characters}
                  bonds={getCompatibleBonds(r.enemy)}
                  allBonds={bonds}
                  value={extra.bond}
                  placeholder="Bond"
                  className="w-full border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded p-1 text-[11px] text-center outline-none focus:border-blue-300 dark:focus:border-cyan-400"
                  onChange={(val) => updateExtra({ ...extra, bond: val })}
                />
              </td>
              <td className="p-1">
                <input
                  type="text"
                  inputMode="numeric"
                  enterKeyHint="done"
                  onKeyDown={handleEnterKey}
                  placeholder="HP"
                  className="w-full border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded p-1 text-[11px] text-center outline-none focus:border-blue-300 dark:focus:border-cyan-400"
                  value={extra.hp}
                  onChange={(e) => updateExtra({ ...extra, hp: e.target.value })}
                />
              </td>
              <td className="p-1.5 text-center">
                <input
                  type="checkbox"
                  className="w-[17px] h-[17px] accent-cyan-600 dark:accent-cyan-500"
                  checked={extra.hasImmunity}
                  onChange={(e) => updateExtra({ ...extra, hasImmunity: e.target.checked })}
                />
              </td>
            </tr>
          );
        };

        const renderMobileResultCard = (r: any, i: number, round: "top" | "bottom") => {
          const isTop = round === "top";
          const extrasArr = isTop ? data.topExtras : data.bottomExtras;
          const extra = extrasArr[i] || { bond: "", hp: "", hasImmunity: false };
          const updateExtra = (nextExtra: ExtraRow) => {
            const nextArr = [...extrasArr];
            nextArr[i] = nextExtra;
            onUpdate(isTop ? { ...data, topExtras: nextArr } : { ...data, bottomExtras: nextArr });
          };

          const selectedBondObj = extra.bond
            ? bonds.find((b) => b.id === extra.bond || b.name === extra.bond)
            : undefined;
          const selectedBondDisplay = selectedBondObj
            ? selectedBondObj.name_vi
              ? `${selectedBondObj.name} (${selectedBondObj.name_vi})`
              : selectedBondObj.name
            : extra.bond;

          return (
            <div
              key={`${round}-mob-res-${i}`}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 divide-y divide-slate-200/70 dark:divide-slate-800/80 text-xs overflow-hidden"
            >
              {/* Row 1: Hero Name + Predicted & Guaranteed 1st Badges */}
              <div className="px-2.5 py-2 flex items-center justify-between gap-2 min-w-0">
                <span className="font-bold text-[13px] text-slate-900 dark:text-white truncate min-w-0">
                  {r.enemy}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="inline-flex items-center gap-1 font-extrabold text-[#9a3412] dark:text-amber-300 bg-amber-500/15 border border-amber-500/35 rounded-md px-1.5 py-0.5 text-[11px] whitespace-nowrap">
                    <span className="font-semibold text-[10px] opacity-85">{isVi ? "Dự đoán" : "Pred"}</span>
                    <span>{Number.isFinite(r.mode) ? r.mode.toFixed(0) : "NaN"}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 font-extrabold text-[#1d4ed8] dark:text-cyan-300 bg-cyan-500/15 border border-cyan-500/35 rounded-md px-1.5 py-0.5 text-[11px] whitespace-nowrap">
                    <span className="font-semibold text-[10px] opacity-85">{isVi ? "Trước" : "1st"}</span>
                    <span>{r.allyMin.toFixed(1)}</span>
                  </span>
                </div>
              </div>

              {/* Row 2: 3 Evenly Distributed Stats (Min | Max | TB) */}
              <div className="px-2.5 py-1.5 grid grid-cols-3 gap-1 text-[11px] text-slate-500 dark:text-slate-400 bg-white/70 dark:bg-slate-900/60">
                <span className="text-left">
                  Min: <strong className="text-slate-800 dark:text-slate-200">{r.min.toFixed(1)}</strong>
                </span>
                <span className="text-center">
                  Max: <strong className="text-slate-800 dark:text-slate-200">{r.max.toFixed(1)}</strong>
                </span>
                <span className="text-right">
                  {isVi ? "TB" : "Avg"}: <strong className="text-slate-800 dark:text-slate-200">{r.mean.toFixed(1)}</strong>
                </span>
              </div>

              {/* Row 3: Full-Width Bond Picker Trigger */}
              <div className="p-2 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setMobileBondTarget({ round, index: i, enemyName: r.enemy })
                  }
                  className="w-full min-h-[38px] flex items-center justify-between gap-2 rounded-md border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-left text-xs transition hover:border-cyan-400 dark:hover:border-cyan-500 min-w-0"
                >
                  <span
                    className={`truncate min-w-0 ${
                      selectedBondDisplay
                        ? "font-semibold text-slate-800 dark:text-slate-100"
                        : "text-slate-400 dark:text-slate-500"
                    }`}
                  >
                    {selectedBondDisplay || (isVi ? "Chọn Bond..." : "Select Bond...")}
                  </span>
                  <Search size={14} className="text-slate-400 shrink-0" />
                </button>
                {extra.bond && (
                  <button
                    type="button"
                    onClick={() => updateExtra({ ...extra, bond: "" })}
                    className="min-h-[38px] min-w-[34px] inline-flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 transition shrink-0"
                    aria-label={isVi ? "Bỏ chọn Bond" : "Clear Bond"}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {/* Row 4: HP Input (flex-1) + Immunity Checkbox (full "Miễn dịch") */}
              <div className="px-2 pb-2 pt-1.5 flex items-center gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  enterKeyHint="done"
                  onKeyDown={handleEnterKey}
                  placeholder="HP"
                  className="flex-1 min-w-0 min-h-[38px] border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-md px-2.5 py-1.5 text-xs outline-none focus:border-blue-300 dark:focus:border-cyan-400"
                  value={extra.hp}
                  onChange={(e) => updateExtra({ ...extra, hp: e.target.value })}
                />
                <label className="shrink-0 whitespace-nowrap min-h-[38px] px-2.5 rounded-md border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    className="w-[16px] h-[16px] accent-cyan-600 dark:accent-cyan-500 shrink-0"
                    checked={extra.hasImmunity}
                    onChange={(e) => updateExtra({ ...extra, hasImmunity: e.target.checked })}
                  />
                  <span>{isVi ? "Miễn dịch" : "Immunity"}</span>
                </label>
              </div>
            </div>
          );
        };

        const activeMobileResults = activeMobileRound === "top" ? data.topResults : data.bottomResults;

        return (
          <div className="flex flex-col gap-3">
            {/* Mobile 2-Tab Round Switch (md:hidden) */}
            <div className="grid md:hidden grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setActiveMobileRound("top")}
                className={`min-h-[34px] rounded-md text-xs font-bold inline-flex items-center justify-center gap-1.5 transition ${
                  activeMobileRound === "top"
                    ? "bg-white dark:bg-slate-800 text-[#1d4ed8] dark:text-cyan-300 shadow-2xs"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                }`}
              >
                <span>{t("gvg_team_top", "Team trên")}</span>
                {topHasData && (
                  <span className="h-1.5 w-1.5 rounded-full bg-cyan-500 shrink-0" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveMobileRound("bottom")}
                className={`min-h-[34px] rounded-md text-xs font-bold inline-flex items-center justify-center gap-1.5 transition ${
                  activeMobileRound === "bottom"
                    ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-300 shadow-2xs"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                }`}
              >
                <span>{t("gvg_team_bottom", "Team dưới")}</span>
                {bottomHasData && (
                  <span className="h-1.5 w-1.5 rounded-full bg-cyan-500 shrink-0" />
                )}
              </button>
            </div>

            {/* 1. Khối Team Trên & Khối Team Dưới */}
            {renderRoundSection("top")}
            {renderRoundSection("bottom")}

            {/* 2. 1 Hàng Nút Hành Động Thống Nhất Phía Dưới Vùng Nhập Liệu */}
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:justify-end items-center gap-2 pt-2.5 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={handleCalculate}
                disabled={isCalculating}
                className={`${currentUser ? "col-span-2 sm:col-span-1" : ""} min-h-[38px] sm:min-h-[40px] flex items-center justify-center bg-cyan-600 hover:bg-cyan-500 text-white px-4 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap disabled:opacity-50`}
              >
                {isCalculating
                  ? isVi
                    ? "Đang tính..."
                    : "Calculating..."
                  : t("gvg_calculate", "Tính Tốc Độ")}
              </button>

              {currentUser && (
                <button
                  type="button"
                  onClick={handleSaveTelemetry}
                  disabled={isSavingTelemetry}
                  className="min-h-[38px] sm:min-h-[40px] flex items-center justify-center gap-1 bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 border border-amber-500/40 px-3 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap disabled:opacity-50"
                >
                  {isSavingTelemetry ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <CloudUpload size={14} />
                  )}
                  <span>{t("gvg_save_telemetry", "Lưu thực chiến")}</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleCopyTable}
                className={`min-h-[38px] sm:min-h-[40px] flex items-center justify-center gap-1 px-3 py-2 rounded-lg text-xs font-bold border transition whitespace-nowrap ${
                  isCopied
                    ? "bg-emerald-500 text-white border-emerald-500"
                    : "bg-white hover:bg-slate-50 text-slate-700 border-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 dark:border-slate-700"
                }`}
              >
                {isCopied ? <Check size={14} /> : <Copy size={14} />}
                <span>
                  {isCopied ? t("codes_copied", "✓ Đã chép") : t("gvg_copy_table", "Copy bảng")}
                </span>
              </button>
            </div>

            {/* 3. BẢNG KẾT QUẢ DỰ ĐOÁN (Desktop Table + Mobile Vertical Cards) */}
            <div className="mt-1 border-t border-gray-200 dark:border-slate-800 pt-3">
              <h3 className="text-[13.5px] sm:text-[14px] font-bold text-[#1e3a8a] dark:text-cyan-400 mb-2">
                {t("gvg_results_title", "Bảng kết quả dự đoán tốc độ")}
                <span className="md:hidden text-[11px] font-semibold text-slate-400 ml-1.5">
                  ({activeMobileRound === "top" ? t("gvg_team_top", "Team trên") : t("gvg_team_bottom", "Team dưới")})
                </span>
              </h3>

              {/* Mobile View (< md): Vertical Flat Result Cards cho vòng đang chọn */}
              <div className="block md:hidden space-y-2">
                {activeMobileResults.length === 0 ? (
                  <div className="py-4 text-center text-xs text-gray-400 dark:text-slate-500 italic rounded-lg border border-dashed border-slate-200 dark:border-slate-800">
                    {isVi
                      ? 'Chưa có kết quả. Nhập thông số rồi nhấn "Tính Tốc Độ".'
                      : 'No results yet. Enter stats and click "Calculate".'}
                  </div>
                ) : (
                  activeMobileResults.map((r, i) =>
                    renderMobileResultCard(r, i, activeMobileRound)
                  )
                )}
              </div>

              {/* Desktop View (>= md): 9-Column Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full min-w-[680px] text-center border-collapse text-[12px]">
                  <thead>
                    <tr className="bg-[#f1f5f9] dark:bg-slate-800/80 text-[#475569] dark:text-slate-300 font-bold border-b border-[#e2e8f0] dark:border-slate-800">
                      <th className="p-1.5 text-left min-w-[90px]">{t("gvg_name", "Tên")}</th>
                      <th className="p-1.5">Min</th>
                      <th className="p-1.5">Max</th>
                      <th className="p-1.5">{isVi ? "TB" : "Avg"}</th>
                      <th className="p-1.5 bg-amber-500/10 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400">
                        {isVi ? "Dự đoán" : "Predicted"}
                      </th>
                      <th className="p-1.5 text-[#1d4ed8] dark:text-cyan-300">
                        {t("gvg_sure_first", "Chắc chắn đi trước")}
                      </th>
                      <th className="p-1.5 min-w-[130px]">Bond</th>
                      <th className="p-1.5 min-w-[65px]">HP</th>
                      <th className="p-1.5 min-w-[55px]">{isVi ? "Miễn dịch" : "Immunity"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.topResults.length === 0 && data.bottomResults.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-4 text-center text-gray-400 dark:text-slate-500 italic">
                          {isVi
                            ? 'Chưa có kết quả. Vui lòng nhập dữ liệu và nhấn "Tính Tốc Độ".'
                            : 'No results yet. Enter stats and click "Calculate".'}
                        </td>
                      </tr>
                    ) : (
                      <>
                        {data.topResults.map((r, i) => renderDesktopResultRow(r, i, "top"))}
                        {data.topResults.length > 0 && data.bottomResults.length > 0 && (
                          <tr className="bg-gray-100/50 dark:bg-slate-800/50">
                            <td
                              colSpan={9}
                              className="py-1 text-center text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest border-b border-[#e2e8f0] dark:border-slate-800"
                            >
                              {isVi ? "Phân cách Team dưới" : "Bottom Team"}
                            </td>
                          </tr>
                        )}
                        {data.bottomResults.map((r, i) => renderDesktopResultRow(r, i, "bottom"))}
                      </>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );
      })()}
      </div>

      {/* Modal chọn Bond riêng cho Mobile (< md) */}
      <MobileBondPickerModal
        isOpen={Boolean(mobileBondTarget)}
        enemyName={mobileBondTarget?.enemyName || ""}
        enemyClass={
          mobileBondTarget
            ? characters.find(
                (c) =>
                  c.name.trim().toLowerCase() ===
                  mobileBondTarget.enemyName.trim().toLowerCase()
              )?.role
            : undefined
        }
        selectedBond={
          mobileBondTarget
            ? (mobileBondTarget.round === "top" ? data.topExtras : data.bottomExtras)[
                mobileBondTarget.index
              ]?.bond || ""
            : ""
        }
        bonds={mobileBondTarget ? getCompatibleBonds(mobileBondTarget.enemyName) : bonds}
        hideNsfwBonds={hideNsfwBonds}
        isVi={isVi}
        onSelect={(bondId) => {
          if (!mobileBondTarget) return;
          const isTop = mobileBondTarget.round === "top";
          const nextArr = [...(isTop ? data.topExtras : data.bottomExtras)];
          if (nextArr[mobileBondTarget.index]) {
            nextArr[mobileBondTarget.index] = {
              ...nextArr[mobileBondTarget.index],
              bond: bondId,
            };
            onUpdate(isTop ? { ...data, topExtras: nextArr } : { ...data, bottomExtras: nextArr });
          }
        }}
        onClose={() => setMobileBondTarget(null)}
      />
    </div>
  );
}

/* =========================================================================
   MAIN COMPONENT: GVGCalculator
   ========================================================================= */
const STORAGE_STATE_KEY = "ark_gvg_calculator_state";

export default function GVGCalculator() {
  const searchParams = useSearchParams();
  const { language, t, user: currentUser, userRole, isAuthLoading } = useLanguage();
  const isVi = language === "vi";

  // Master Data
  const [characters, setCharacters] = useState<
    { id: string; name: string; avatarUrl?: string; role?: string }[]
  >(
    REAL_CHARACTERS.map((rc) => ({
      id: rc.id,
      name: rc.name,
      avatarUrl: rc.avatarUrl,
      role: rc.role,
    }))
  );
  const [bonds, setBonds] = useState<MasterBondRecord[]>(
    BONDS.map((b) => ({ id: b.id, name: b.name, class: b.class, thumbnail_url: b.thumbnailUrl }))
  );
  const [telemetryStats, setTelemetryStats] = useState<Record<string, CharacterTelemetryStats>>({});

  // Tower Management State
  const [openTowerIds, setOpenTowerIds] = useState<TowerId[]>(["top"]);
  const [activeMobileTower, setActiveMobileTower] = useState<TowerId>("top");
  const [collapsedTowerIds, setCollapsedTowerIds] = useState<TowerId[]>([]);
  const [towersData, setTowersData] = useState<Record<TowerId, TowerData>>({
    top: createDefaultTowerData(),
    mid: createDefaultTowerData(),
    bot: createDefaultTowerData(),
    main: createDefaultTowerData(),
  });
  const [isStorageHydrated, setIsStorageHydrated] = useState(false);
  const [dispatchRoundTarget, setDispatchRoundTarget] = useState<{
    tower: TowerId;
    round: "top" | "bottom";
    seq: number;
  } | null>(null);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<{ msg: string; type: "success" | "error" } | null>(null);
  const showToast = useCallback((msg: string, type: "success" | "error" = "success") => {
    setToastMessage({ msg, type });
    setTimeout(() => setToastMessage(null), 3500);
  }, []);

  // Quick Dispatch State (khi URL có ?def=...&off=...)
  const [dispatchDef, setDispatchDef] = useState<string[]>([]);
  const [dispatchOff, setDispatchOff] = useState<string[]>([]);
  const [dispatchTower, setDispatchTower] = useState<TowerId>("top");
  const [dispatchRound, setDispatchRound] = useState<"top" | "bottom">("top");
  const [isDispatchDismissed, setIsDispatchDismissed] = useState(false);

  // 1. Phục hồi toàn bộ state & kết quả đã tính từ sessionStorage (chỉ giữ trong phiên hiện tại)
  useEffect(() => {
    try {
      const savedStateRaw = sessionStorage.getItem(STORAGE_STATE_KEY);
      if (savedStateRaw) {
        const parsedState = JSON.parse(savedStateRaw);
        if (parsedState && typeof parsedState === "object") {
          if (Array.isArray(parsedState.openTowerIds) && parsedState.openTowerIds.length > 0) {
            setOpenTowerIds(parsedState.openTowerIds);
          }
          if (
            parsedState.activeMobileTower &&
            ["top", "mid", "bot", "main"].includes(parsedState.activeMobileTower)
          ) {
            setActiveMobileTower(parsedState.activeMobileTower);
          } else if (Array.isArray(parsedState.openTowerIds) && parsedState.openTowerIds.length > 0) {
            setActiveMobileTower(parsedState.openTowerIds[0]);
          }
          if (Array.isArray(parsedState.collapsedTowerIds)) {
            setCollapsedTowerIds(parsedState.collapsedTowerIds);
          }
          if (parsedState.towersData && typeof parsedState.towersData === "object") {
            setTowersData((prev) => {
              const merged = { ...prev };
              (["top", "mid", "bot", "main"] as TowerId[]).forEach((tId) => {
                if (parsedState.towersData[tId] && typeof parsedState.towersData[tId] === "object") {
                  merged[tId] = {
                    ...createDefaultTowerData(),
                    ...parsedState.towersData[tId],
                  };
                }
              });
              return merged;
            });
          }
        }
      }
    } catch (e) {
      console.error("Lỗi đọc sessionStorage GVG:", e);
    } finally {
      setIsStorageHydrated(true);
    }
  }, []);

  // 2. Lưu đồng bộ nhập liệu + kết quả đã tính vào sessionStorage sau khi đã phục hồi xong
  useEffect(() => {
    if (!isStorageHydrated) return;
    try {
      sessionStorage.setItem(
        STORAGE_STATE_KEY,
        JSON.stringify({
          openTowerIds,
          activeMobileTower,
          collapsedTowerIds,
          towersData,
        })
      );
    } catch (e) {
      console.error("Lỗi lưu sessionStorage GVG:", e);
    }
  }, [isStorageHydrated, openTowerIds, activeMobileTower, collapsedTowerIds, towersData]);

  // 3. Đồng bộ Auth qua LanguageContext (giữ lại placeholder sạch)

  // 4. Tải Master Characters, Master Bonds & Telemetry Stats
  const loadTelemetry = useCallback(async () => {
    const stats = await fetchAllTelemetryStats();
    setTelemetryStats(stats);
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) return;

    // Load master_characters (chỉ lấy tướng đang bật)
    supabase
      .from("master_characters")
      .select("id, name, avatar_url, role, is_active")
      .order("name", { ascending: true })
      .then(({ data }) => {
        if (data && data.length > 0) {
          const activeChars = data.filter((c) => c.is_active !== false);
          setCharacters(
            activeChars.map((c) => ({
              id: c.id,
              name: c.name,
              avatarUrl: c.avatar_url,
              role: c.role,
            }))
          );
        }
      });

    // Load master_bonds (có name_vi, chỉ lấy Bond đang bật)
    supabase
      .from("master_bonds")
      .select("id, name, name_vi, class, thumbnail_url, is_active")
      .order("name", { ascending: true })
      .then(({ data }) => {
        if (data && data.length > 0) {
          setBonds(data.filter((b) => b.is_active !== false));
        }
      });

    loadTelemetry();
  }, [loadTelemetry]);

  // 5. Kiểm tra tham số URL (?def=...&off=...)
  useEffect(() => {
    const defParam = searchParams.get("def");
    const offParam = searchParams.get("off");

    if (defParam || offParam) {
      const defParsed = defParam
        ? defParam.split(",").map((s) => s.trim()).filter(Boolean)
        : [];
      const offParsed = offParam
        ? offParam.split(",").map((s) => s.trim()).filter(Boolean)
        : [];

      if (defParsed.length > 0 || offParsed.length > 0) {
        setDispatchDef(defParsed);
        setDispatchOff(offParsed);
        setIsDispatchDismissed(false);
      }
    }
  }, [searchParams]);

  // Xử lý Điền vào bảng từ Thanh Điều Phối
  const handleApplyDispatch = () => {
    const towerObj = ALL_TOWERS.find((tw) => tw.id === dispatchTower) || ALL_TOWERS[0];
    const towerLabel = isVi ? towerObj.name : towerObj.nameEn;
    const roundLabel = dispatchRound === "top" ? t("gvg_team_top", "Team trên") : t("gvg_team_bottom", "Team dưới");

    // Mở tháp nếu đang đóng
    if (!openTowerIds.includes(dispatchTower)) {
      setOpenTowerIds((prev) => [...prev, dispatchTower]);
    }
    // Chuyển tab Mobile sang đúng tháp & vòng vừa nạp
    setActiveMobileTower(dispatchTower);
    setDispatchRoundTarget({ tower: dispatchTower, round: dispatchRound, seq: Date.now() });
    // Mở rộng tháp nếu đang thu gọn
    setCollapsedTowerIds((prev) => prev.filter((id) => id !== dispatchTower));

    // Điền tướng vào tháp & vòng đã chọn, reset toàn bộ thông số cũ của các dòng bị ghi đè và xóa kết quả cũ
    setTowersData((prev) => {
      const currentTowerData = prev[dispatchTower] || createDefaultTowerData();
      const isTop = dispatchRound === "top";
      const alliesKey = isTop ? "topAllies" : "bottomAllies";
      const enemiesKey = isTop ? "topEnemies" : "bottomEnemies";
      const extrasKey = isTop ? "topExtras" : "bottomExtras";
      const resultsKey = isTop ? "topResults" : "bottomResults";

      const newAllies = [...currentTowerData[alliesKey]];
      dispatchOff.slice(0, 3).forEach((name, i) => {
        newAllies[i] = { name, start: "", end: "", speed: "" };
      });

      const newEnemies = [...currentTowerData[enemiesKey]];
      const newExtras = [...currentTowerData[extrasKey]];
      dispatchDef.slice(0, 3).forEach((name, i) => {
        newEnemies[i] = { name, start: "", end: "" };
        newExtras[i] = { bond: "", hp: "", hasImmunity: false };
      });

      return {
        ...prev,
        [dispatchTower]: {
          ...currentTowerData,
          [alliesKey]: newAllies,
          [enemiesKey]: newEnemies,
          [extrasKey]: newExtras,
          [resultsKey]: [],
        },
      };
    });

    showToast(
      isVi
        ? `✓ Đã điền đội hình vào ${towerLabel} (${roundLabel})!`
        : `✓ Loaded formation into ${towerLabel} (${roundLabel})!`
    );
    setIsDispatchDismissed(true);
  };

  // Tính tất cả các tháp đang mở hoặc có dữ liệu
  const handleCalculateAll = () => {
    let anyCalculated = false;
    const newTowersData = { ...towersData };

    ALL_TOWERS.forEach((tw) => {
      const tId = tw.id;
      const tData = newTowersData[tId];
      if (!tData) return;

      const validTopAllies = tData.topAllies
        .map((a) => ({
          ...a,
          start: a.start.trim() === "" ? 0 : Number(a.start),
          end: a.end.trim() === "" ? 100 : Number(a.end),
          speed: Number(a.speed),
        }))
        .filter((a) => a.end > 0 && a.speed > 0);
      const validTopEnemies = tData.topEnemies
        .map((e) => ({
          ...e,
          start: e.start.trim() === "" ? 0 : Number(e.start),
          end: Number(e.end),
        }))
        .filter((e) => e.end > 0);
      const validBottomAllies = tData.bottomAllies
        .map((a) => ({
          ...a,
          start: a.start.trim() === "" ? 0 : Number(a.start),
          end: a.end.trim() === "" ? 100 : Number(a.end),
          speed: Number(a.speed),
        }))
        .filter((a) => a.end > 0 && a.speed > 0);
      const validBottomEnemies = tData.bottomEnemies
        .map((e) => ({
          ...e,
          start: e.start.trim() === "" ? 0 : Number(e.start),
          end: Number(e.end),
        }))
        .filter((e) => e.end > 0);

      let topRes: any[] = [];
      let botRes: any[] = [];

      if (validTopAllies.length > 0 && validTopEnemies.length > 0) {
        topRes = computeSpeed(validTopAllies, validTopEnemies, 1000000);
        anyCalculated = true;
      }
      if (validBottomAllies.length > 0 && validBottomEnemies.length > 0) {
        botRes = computeSpeed(validBottomAllies, validBottomEnemies, 1000000);
        anyCalculated = true;
      }

      newTowersData[tId] = {
        ...tData,
        topResults: topRes,
        bottomResults: botRes,
      };
    });

    setTowersData(newTowersData);

    if (anyCalculated) {
      showToast(
        isVi
          ? "Đã tính toán tốc độ cho tất cả các tháp đang mở!"
          : "Calculated speed predictions for all open towers!"
      );
    } else {
      showToast(
        isVi
          ? "Chưa có tháp nào đủ thông số Tốc độ và Ag chính để tính!"
          : "No open towers have sufficient Speed & Main Ag inputs!",
        "error"
      );
    }
  };

  // Copy tất cả bảng kết quả
  const handleCopyAllTables = () => {
    const lines: string[] = [
      isVi ? "=== BÁO CÁO TÍNH TỐC ĐỘ GVG TOÀN DIỆN ===" : "=== FULL GVG SPEED PREDICTION REPORT ===",
    ];
    let count = 0;

    ALL_TOWERS.forEach((towerObj) => {
      const tId = towerObj.id;
      const tData = towersData[tId];
      if (!tData) return;
      if (tData.topResults.length === 0 && tData.bottomResults.length === 0) return;

      count++;
      lines.push(`\n>>> ${(isVi ? towerObj.name : towerObj.nameEn).toUpperCase()} <<<`);

      if (tData.topResults.length > 0) {
        lines.push(isVi ? "[Team Trên]" : "[Top Team]");
        tData.topResults.forEach((r, idx) => {
          const extra = tData.topExtras[idx] || { bond: "", hp: "", hasImmunity: false };
          const bondObj = bonds.find((b) => b.id === extra.bond || b.name === extra.bond);
          const bondStr = bondObj ? (bondObj.name_vi ? `${bondObj.name} (${bondObj.name_vi})` : bondObj.name) : (extra.bond || "-");
          lines.push(
            isVi
              ? `• ${r.enemy}: Min ${r.min.toFixed(1)} | Max ${r.max.toFixed(1)} | TB ${r.mean.toFixed(1)} | Dự đoán: ${r.mode.toFixed(0)} Spd | Chắc chắn đi trước: ${r.allyMin.toFixed(1)} | Bond: ${bondStr} | HP: ${extra.hp || "-"}${extra.hasImmunity ? " | [Miễn dịch]" : ""}`
              : `• ${r.enemy}: Min ${r.min.toFixed(1)} | Max ${r.max.toFixed(1)} | Avg ${r.mean.toFixed(1)} | Predicted: ${r.mode.toFixed(0)} Spd | Guaranteed 1st: ${r.allyMin.toFixed(1)} | Bond: ${bondStr} | HP: ${extra.hp || "-"}${extra.hasImmunity ? " | [Immunity]" : ""}`
          );
        });
      }

      if (tData.bottomResults.length > 0) {
        lines.push(isVi ? "[Team Dưới]" : "[Bottom Team]");
        tData.bottomResults.forEach((r, idx) => {
          const extra = tData.bottomExtras[idx] || { bond: "", hp: "", hasImmunity: false };
          const bondObj = bonds.find((b) => b.id === extra.bond || b.name === extra.bond);
          const bondStr = bondObj ? (bondObj.name_vi ? `${bondObj.name} (${bondObj.name_vi})` : bondObj.name) : (extra.bond || "-");
          lines.push(
            isVi
              ? `• ${r.enemy}: Min ${r.min.toFixed(1)} | Max ${r.max.toFixed(1)} | TB ${r.mean.toFixed(1)} | Dự đoán: ${r.mode.toFixed(0)} Spd | Chắc chắn đi trước: ${r.allyMin.toFixed(1)} | Bond: ${bondStr} | HP: ${extra.hp || "-"}${extra.hasImmunity ? " | [Miễn dịch]" : ""}`
              : `• ${r.enemy}: Min ${r.min.toFixed(1)} | Max ${r.max.toFixed(1)} | Avg ${r.mean.toFixed(1)} | Predicted: ${r.mode.toFixed(0)} Spd | Guaranteed 1st: ${r.allyMin.toFixed(1)} | Bond: ${bondStr} | HP: ${extra.hp || "-"}${extra.hasImmunity ? " | [Immunity]" : ""}`
          );
        });
      }
    });

    if (count === 0) {
      showToast(
        isVi
          ? "Chưa có tháp nào có kết quả tính toán để sao chép!"
          : "No towers have calculated results to copy yet!",
        "error"
      );
      return;
    }

    navigator.clipboard
      .writeText(lines.join("\n"))
      .then(() =>
        showToast(
          isVi
            ? `✓ Đã sao chép toàn bộ kết quả của ${count} tháp!`
            : `✓ Copied results for ${count} tower(s)!`
        )
      )
      .catch(() =>
        showToast(
          isVi ? "Lỗi khi sao chép toàn bộ bảng" : "Failed to copy tables",
          "error"
        )
      );
  };

  const towersWithDataCount = useMemo(
    () => ALL_TOWERS.filter((tw) => hasTowerData(towersData[tw.id])).length,
    [towersData]
  );

  // Danh sách tháp cần render (đảm bảo activeMobileTower luôn có mặt để Mobile chỉ hiển thị đúng 1 tháp)
  const renderedTowerIds = useMemo(() => {
    if (openTowerIds.includes(activeMobileTower)) return openTowerIds;
    return [activeMobileTower, ...openTowerIds];
  }, [openTowerIds, activeMobileTower]);

  // Mở khóa Tính Tốc GVG cho mọi tài khoản đã đăng nhập (Viewer, Contributor, Admin)
  const canAccessGvg = Boolean(currentUser);

  if (isAuthLoading) {
    return (
      <div className="max-w-[1420px] mx-auto px-4 py-20 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
        <Loader2 className="h-7 w-7 animate-spin text-cyan-500" />
        <p className="text-sm font-medium">{t("role_gate_checking", "Đang kiểm tra quyền truy cập...")}</p>
      </div>
    );
  }

  if (!canAccessGvg) {
    return (
      <div className="max-w-xl mx-auto px-4 py-14 sm:py-20">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 text-center shadow-lg space-y-5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-cyan-500/10 border border-cyan-500/25 text-cyan-500">
            <Lock className="h-7 w-7" />
          </div>

          <div className="space-y-2">
            <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
              {t("role_gate_gvg_title", "Đăng Nhập Để Sử Dụng Tính Tốc GVG")}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {t(
                "role_gate_gvg_desc",
                "Đăng nhập tài khoản để sử dụng công cụ Tính Tốc GVG miễn phí."
              )}
            </p>
            <p className="text-xs text-slate-400 dark:text-slate-500">
              {t(
                "role_gate_login_hint",
                "Hỗ trợ đầy đủ 4 cụm Tháp và mô phỏng Monte Carlo cho mọi thành viên đã đăng nhập Google."
              )}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 pt-2">
            {isSupabaseConfigured && (
              <button
                type="button"
                onClick={() => {
                  supabase.auth.signInWithOAuth({
                    provider: "google",
                    options: {
                      redirectTo:
                        typeof window !== "undefined" ? window.location.href : undefined,
                    },
                  });
                }}
                className="min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm transition active:scale-95"
              >
                <Zap className="h-4 w-4 fill-current" />
                <span>{t("common_login_google", "Đăng nhập Google")}</span>
              </button>
            )}

            <Link
              href="/"
              className="min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 px-5 py-2.5 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200 transition"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>{t("common_back_home", "Về Trang Chủ")}</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1420px] mx-auto px-3 sm:px-6 lg:px-8 py-3 sm:py-5 font-sans text-[#172033] dark:text-slate-100 min-h-screen transition-colors duration-150">
      {/* Toast Feedback */}
      {toastMessage && (
        <div className="fixed bottom-[76px] md:bottom-6 right-3 md:right-6 left-3 md:left-auto z-50 animate-in fade-in slide-in-from-bottom-5 duration-300 pointer-events-none flex justify-end">
          <div
            className={`flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-xl text-xs font-bold border md:backdrop-blur-md pointer-events-auto max-w-full ${
              toastMessage.type === "success"
                ? "bg-emerald-600/95 text-white border-emerald-400/40"
                : "bg-rose-600/95 text-white border-rose-400/40"
            }`}
          >
            {toastMessage.type === "success" ? <Check size={16} /> : <AlertCircle size={16} />}
            <span>{toastMessage.msg}</span>
          </div>
        </div>
      )}

      {/* THANH ĐIỀU PHỐI NHANH (KHI NHẬN TƯỚNG TỪ MATCHUP /GVG?DEF=...&OFF=...) */}
      {(dispatchDef.length > 0 || dispatchOff.length > 0) && !isDispatchDismissed && (
        <div className="mb-4 p-3 sm:p-4 rounded-xl bg-white dark:bg-slate-900 border border-cyan-500/35 dark:border-cyan-500/30 animate-in fade-in duration-200">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5 leading-snug">
                  <Zap size={16} className="text-cyan-500 shrink-0" />
                  <span>
                    {isVi
                      ? "Điều Phối Đội Hình Chiến Thuật"
                      : "Quick Formation Dispatch"}
                  </span>
                </h3>
                <button
                  type="button"
                  onClick={() => setIsDispatchDismissed(true)}
                  className="lg:hidden h-7 w-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 -mr-1 -mt-0.5"
                  title={isVi ? "Bỏ qua" : "Dismiss"}
                  aria-label={isVi ? "Bỏ qua" : "Dismiss"}
                >
                  <X size={16} />
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                <div>
                  <span className="font-bold text-rose-600 dark:text-rose-400">
                    {isVi ? "Phe địch (Thủ):" : "Enemies (Def):"}
                  </span>{" "}
                  {dispatchDef.length > 0 ? dispatchDef.join(", ") : `[${isVi ? "Trống" : "Empty"}]`}
                </div>
                <div>
                  <span className="font-bold text-cyan-600 dark:text-cyan-400">
                    {isVi ? "Phe mình (Công):" : "Allies (Atk):"}
                  </span>{" "}
                  {dispatchOff.length > 0 ? dispatchOff.join(", ") : `[${isVi ? "Trống" : "Empty"}]`}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full lg:w-auto shrink-0">
              {/* Chọn Tháp bằng CustomSelect */}
              <CustomSelect
                value={dispatchTower}
                onChange={(val) => setDispatchTower(val as TowerId)}
                options={ALL_TOWERS.map((tw) => ({
                  value: tw.id,
                  label: isVi ? tw.name : tw.nameEn,
                }))}
                ariaLabel={isVi ? "Chọn tháp" : "Select tower"}
                size="sm"
                className="w-full sm:w-auto"
                buttonClassName="w-full h-9 justify-between"
              />

              {/* Chọn Vòng bằng CustomSelect */}
              <CustomSelect
                value={dispatchRound}
                onChange={(val) => setDispatchRound(val as "top" | "bottom")}
                options={[
                  { value: "top", label: t("gvg_team_top", "Team trên") },
                  { value: "bottom", label: t("gvg_team_bottom", "Team dưới") },
                ]}
                ariaLabel={isVi ? "Chọn team" : "Select team"}
                size="sm"
                align="right"
                className="w-full sm:w-auto"
                buttonClassName="w-full h-9 justify-between"
              />

              <button
                type="button"
                onClick={handleApplyDispatch}
                className="col-span-2 sm:col-span-1 w-full sm:w-auto min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold shadow-xs transition-all active:scale-95 whitespace-nowrap"
              >
                <Check size={14} />
                <span>{isVi ? "Điền vào bảng" : "Apply to Tower"}</span>
              </button>

              <button
                type="button"
                onClick={() => setIsDispatchDismissed(true)}
                className="hidden lg:flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
                title={isVi ? "Bỏ qua" : "Dismiss"}
                aria-label={isVi ? "Bỏ qua" : "Dismiss"}
              >
                <X size={16} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOP HEADER & THANH ĐIỀU KHIỂN THÁP (ẩn tiêu đề & mô tả trên Mobile để vào thẳng bảng tính) */}
      <div
        className={`${
          towersWithDataCount >= 2 ? "flex" : "hidden md:flex"
        } flex-col lg:flex-row justify-between items-start lg:items-end mb-3 sm:mb-4 gap-2.5 sm:gap-3`}
      >
        <div className="hidden md:block">
          <h1 className="text-[18px] sm:text-[20px] m-0 tracking-tight font-bold text-[#172033] dark:text-white flex items-center gap-2">
            {t("gvg_title", "Ark Re:Code GVG - Tính tốc độ")}
          </h1>
        </div>

        {/* Chỉ hiện [Tính tất cả] & [Copy tất cả bảng] khi có >= 2 tháp có dữ liệu */}
        {towersWithDataCount >= 2 && (
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full lg:w-auto">
            <button
              type="button"
              onClick={handleCalculateAll}
              className="min-h-[38px] sm:min-h-[40px] flex items-center justify-center bg-cyan-600 hover:bg-cyan-500 text-white font-bold px-3 py-1.5 rounded-lg text-xs whitespace-nowrap"
            >
              {t("gvg_calc_all", "Tính tất cả")}
            </button>
            <button
              type="button"
              onClick={handleCopyAllTables}
              className="min-h-[38px] sm:min-h-[40px] flex items-center justify-center bg-[#e5e7eb] hover:bg-gray-300 text-[#334155] dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 font-bold px-3 py-1.5 rounded-lg text-xs whitespace-nowrap"
            >
              {t("gvg_copy_all", "Copy tất cả bảng")}
            </button>
          </div>
        )}
      </div>

      {/* MOBILE 4-TOWER QUICK TABS (phẳng gạch chân Cyan full-width: Trên | Giữa | Dưới | Chính + chấm dữ liệu) */}
      <div className="md:hidden grid grid-cols-4 w-full border-b border-slate-200 dark:border-slate-800 mb-3">
        {ALL_TOWERS.map((tower) => {
          const isActive = activeMobileTower === tower.id;
          const hasData = hasTowerData(towersData[tower.id]);
          return (
            <button
              key={tower.id}
              type="button"
              onClick={() => {
                setActiveMobileTower(tower.id);
                if (!openTowerIds.includes(tower.id)) {
                  setOpenTowerIds((prev) => [...prev, tower.id]);
                }
                setCollapsedTowerIds((prev) => prev.filter((id) => id !== tower.id));
              }}
              className={`pb-2.5 pt-1 text-xs font-bold inline-flex items-center justify-center gap-1 border-b-2 transition-colors whitespace-nowrap ${
                isActive
                  ? "border-cyan-500 text-cyan-600 dark:text-cyan-400"
                  : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              <span>{isVi ? tower.shortName : tower.shortNameEn}</span>
              {hasData && (
                <span className="h-1.5 w-1.5 rounded-full bg-cyan-500 shrink-0" />
              )}
            </button>
          );
        })}
      </div>

      {/* DESKTOP 4-TOWER SELECTOR (giữ nguyên mở song song nhiều tháp) */}
      <div className="hidden md:block p-2.5 mb-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <div className="grid grid-cols-4 gap-2 w-full">
          {ALL_TOWERS.map((tower) => {
            const isOpen = openTowerIds.includes(tower.id);
            const towerLabel = isVi ? tower.name : tower.nameEn;
            const hasData = hasTowerData(towersData[tower.id]);
            return (
              <button
                key={tower.id}
                type="button"
                onClick={() => {
                  if (isOpen) {
                    if (openTowerIds.length > 1) {
                      setOpenTowerIds(openTowerIds.filter((id) => id !== tower.id));
                    } else {
                      showToast(
                        isVi
                          ? "Nên giữ lại ít nhất 1 tháp tính tốc!"
                          : "Keep at least 1 open tower!"
                      );
                    }
                  } else {
                    setOpenTowerIds([...openTowerIds, tower.id]);
                    setCollapsedTowerIds(collapsedTowerIds.filter((id) => id !== tower.id));
                  }
                }}
                className={`min-h-[40px] w-full px-3 py-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 border ${
                  isOpen
                    ? "bg-cyan-600 text-white border-transparent"
                    : "bg-slate-50 dark:bg-slate-950/60 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                {isOpen ? <Check size={14} className="shrink-0" /> : <Plus size={14} className="shrink-0" />}
                <span className="truncate">{towerLabel}</span>
                {hasData && (
                  <span
                    className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                      isOpen ? "bg-white" : "bg-cyan-500"
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* DANH SÁCH CÁC THÁP ĐANG MỞ */}
      {renderedTowerIds.length === 0 ? (
        <div className="p-8 text-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-sm font-semibold text-slate-500 dark:text-slate-400 mb-3">
            {isVi
              ? "Chưa có tháp nào được mở. Chọn một tháp để bắt đầu tính tốc độ:"
              : "No open towers. Choose a tower below to start calculating:"}
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {ALL_TOWERS.map((tw) => (
              <button
                key={tw.id}
                onClick={() => {
                  setOpenTowerIds([tw.id]);
                  setActiveMobileTower(tw.id);
                }}
                className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold bg-cyan-600 hover:bg-cyan-500 text-white transition-all shadow-xs"
              >
                + {isVi ? `Mở ${tw.name}` : `Open ${tw.nameEn}`}
              </button>
            ))}
          </div>
        </div>
      ) : (
        renderedTowerIds.map((towerId) => {
          const towerObj = ALL_TOWERS.find((t) => t.id === towerId);
          if (!towerObj) return null;

          const data = towersData[towerId] || createDefaultTowerData();
          const isCollapsed = collapsedTowerIds.includes(towerId);
          const isVisibleOnDesktop = openTowerIds.includes(towerId);

          return (
            <div
              key={towerId}
              className={`${
                towerId === activeMobileTower ? "block" : "hidden"
              } ${isVisibleOnDesktop ? "md:block" : "md:hidden"}`}
            >
              <TowerCard
                tower={towerObj}
                data={data}
                isCollapsed={isCollapsed}
                currentUser={currentUser}
                characters={characters}
                bonds={bonds}
                telemetryStats={telemetryStats}
                dispatchRoundTarget={dispatchRoundTarget}
                onUpdate={(updated) =>
                  setTowersData((prev) => ({
                    ...prev,
                    [towerId]: updated,
                  }))
                }
                onToggleCollapse={() => {
                  if (isCollapsed) {
                    setCollapsedTowerIds(collapsedTowerIds.filter((id) => id !== towerId));
                  } else {
                    setCollapsedTowerIds([...collapsedTowerIds, towerId]);
                  }
                }}
                onClose={() => {
                  setOpenTowerIds(openTowerIds.filter((id) => id !== towerId));
                }}
                showToast={showToast}
                onRefreshTelemetry={loadTelemetry}
              />
            </div>
          );
        })
      )}
    </div>
  );
}
