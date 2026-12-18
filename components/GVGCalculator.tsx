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

export const ALL_TOWERS: { id: TowerId; name: string; nameEn: string }[] = [
  { id: "top", name: "Tháp trên", nameEn: "Top Tower" },
  { id: "mid", name: "Tháp giữa", nameEn: "Mid Tower" },
  { id: "bot", name: "Tháp dưới", nameEn: "Bottom Tower" },
  { id: "main", name: "Nhà chính", nameEn: "Main Stronghold" },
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

const handleEnterKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
  if (e.key === "Enter") {
    e.preventDefault();
    const inputs = Array.from(
      document.querySelectorAll('input:not([type="checkbox"])')
    ) as HTMLInputElement[];
    const index = inputs.indexOf(e.currentTarget);
    if (index > -1 && index < inputs.length - 1) {
      inputs[index + 1].focus();
    }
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
  const [dropdownPos, setDropdownPos] = useState({ top: 0, left: 0, width: 220 });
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

  // Dropdown portal position calculation (không bị cắt khuất bởi overflow-x-auto)
  const updatePosition = useCallback(() => {
    if (inputRef.current) {
      const rect = inputRef.current.getBoundingClientRect();
      const popWidth = Math.max(rect.width, type === "bond" ? 270 : 200);
      let left = rect.left;
      if (left + popWidth > window.innerWidth - 12) {
        left = window.innerWidth - popWidth - 12;
      }
      if (left < 10) left = 10;

      setDropdownPos({
        top: rect.bottom + 4,
        left,
        width: popWidth,
      });
    }
  }, [type]);

  useEffect(() => {
    if (isOpen) {
      updatePosition();
      const onScroll = () => updatePosition();
      window.addEventListener("scroll", onScroll, true);
      window.addEventListener("resize", onScroll);
      return () => {
        window.removeEventListener("scroll", onScroll, true);
        window.removeEventListener("resize", onScroll);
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
              top: dropdownPos.top,
              left: dropdownPos.left,
              width: dropdownPos.width,
              zIndex: 99999,
            }}
            className="max-h-60 overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl py-1 text-xs scrollbar-thin animate-in fade-in zoom-in-95 duration-100"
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
   COMPONENT: TowerCard
   ========================================================================= */
interface TowerCardProps {
  tower: { id: TowerId; name: string; nameEn: string };
  data: TowerData;
  isCollapsed: boolean;
  currentUser: User | null;
  characters: { id: string; name: string; avatarUrl?: string; role?: string }[];
  bonds: MasterBondRecord[];
  telemetryStats: Record<string, CharacterTelemetryStats>;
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
  onUpdate,
  onToggleCollapse,
  onClose,
  showToast,
  onRefreshTelemetry,
}: TowerCardProps) {
  const { language, t } = useLanguage();
  const isVi = language === "vi";
  const towerLabel = isVi ? tower.name : tower.nameEn;
  const [isCalculating, setIsCalculating] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [isSavingTelemetry, setIsSavingTelemetry] = useState(false);
  const [isTopRoundCollapsed, setIsTopRoundCollapsed] = useState(false);
  const [isBottomRoundCollapsed, setIsBottomRoundCollapsed] = useState(false);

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
        .map((a) => ({ ...a, start: Number(a.start), end: Number(a.end), speed: Number(a.speed) }))
        .filter((a) => a.end > 0 && a.speed > 0);
      const validTopEnemies = data.topEnemies
        .map((e) => ({ ...e, start: Number(e.start), end: Number(e.end) }))
        .filter((e) => e.end > 0);
      const validBottomAllies = data.bottomAllies
        .map((a) => ({ ...a, start: Number(a.start), end: Number(a.end), speed: Number(a.speed) }))
        .filter((a) => a.end > 0 && a.speed > 0);
      const validBottomEnemies = data.bottomEnemies
        .map((e) => ({ ...e, start: Number(e.start), end: Number(e.end) }))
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

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-3 sm:p-4 mb-4 transition-colors duration-150">
      {/* HEADER THÁP */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-3 pb-2.5 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-5 bg-[#2563eb] dark:bg-cyan-500 rounded-full"></div>
            <h2 className="text-base sm:text-[17px] font-bold text-[#1e3a8a] dark:text-cyan-400 m-0">
              {towerLabel}
            </h2>
            {isCollapsed && (
              <span className="text-[11px] text-slate-400 italic">
                ({t("gvg_collapse", "Đang thu gọn")})
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="sm:hidden min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
            title={isVi ? "Đóng tháp này" : "Close tower"}
          >
            <X size={16} />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={handleCalculate}
            disabled={isCalculating}
            className="min-h-[38px] flex items-center justify-center bg-[#2563eb] hover:bg-blue-700 dark:bg-cyan-600 dark:hover:bg-cyan-500 text-white px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap disabled:opacity-50"
          >
            {isCalculating ? (isVi ? "Đang tính..." : "Calculating...") : t("gvg_calculate", "Tính Tốc Độ")}
          </button>

          <button
            type="button"
            onClick={handleCopyTable}
            className={`min-h-[38px] flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
              isCopied
                ? "bg-emerald-500 text-white"
                : "bg-[#e5e7eb] hover:bg-gray-300 text-[#334155] dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200"
            }`}
          >
            {isCopied ? <Check size={14} /> : <Copy size={14} />}
            <span>{isCopied ? t("codes_copied", "✓ Đã chép") : t("gvg_copy_table", "Copy bảng")}</span>
          </button>

          {/* Nút [Lưu chỉ số thực chiến] */}
          {currentUser && (
            <button
              type="button"
              onClick={handleSaveTelemetry}
              disabled={isSavingTelemetry}
              className="min-h-[38px] flex items-center justify-center gap-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300/80 dark:bg-amber-500/15 dark:hover:bg-amber-500/25 dark:text-amber-300 dark:border-amber-500/35 px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap disabled:opacity-50"
              title={
                isVi
                  ? "Lưu chỉ số tốc độ và trang bị phe địch lên cơ sở dữ liệu Telemetry"
                  : "Upload enemy speed & equipment telemetry to the database"
              }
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
            onClick={handleClear}
            className="min-h-[38px] flex items-center justify-center bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 dark:bg-rose-500/10 dark:hover:bg-rose-500/20 dark:text-rose-300 dark:border-rose-500/30 px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap"
          >
            {t("gvg_clear", "Xóa nhập")}
          </button>

          <button
            type="button"
            onClick={onToggleCollapse}
            className={`${currentUser ? "col-span-2 sm:col-span-1" : ""} min-h-[38px] flex items-center justify-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 px-3 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap`}
            title={isCollapsed ? t("gvg_expand", "Mở rộng") : t("gvg_collapse", "Thu gọn")}
          >
            {isCollapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
            <span>{isCollapsed ? t("gvg_expand", "Mở rộng") : t("gvg_collapse", "Thu gọn")}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="hidden sm:flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
            title={isVi ? "Đóng tháp này" : "Close tower"}
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* THÂN BẢNG NHẬP LIỆU THEO TỪNG VÒNG & KẾT QUẢ */}
      {!isCollapsed && (() => {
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
              className={`${!isTop ? "pt-3 border-t border-slate-200 dark:border-slate-800" : ""} space-y-3`}
            >
              {/* Header Vòng phẳng kèm đường kẻ phân tách */}
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800/80">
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

              {!roundCollapsed && (
                <div className="grid grid-cols-1 lg:grid-cols-[0.95fr_1.05fr] gap-4 items-start">
                  {/* Phe mình của vòng */}
                  <div className="flex flex-col min-w-0">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-[12px] font-extrabold text-[#1d4ed8] bg-[#dbeafe] dark:text-cyan-300 dark:bg-cyan-950/70 dark:border dark:border-cyan-800/50 px-2.5 py-0.5 rounded-md">
                        {t("gvg_my_team", "Phe mình")}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateAllies([...allies, { name: "", start: "", end: "", speed: "" }])
                        }
                        className="min-h-[32px] text-[#334155] bg-[#e5e7eb] hover:bg-gray-300 dark:text-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 px-2.5 py-1 rounded-md text-[11px] font-bold flex items-center gap-1"
                      >
                        <Plus size={12} /> {isVi ? "Dòng" : "Row"}
                      </button>
                    </div>

                    <div className="divide-y divide-slate-100 dark:divide-slate-800/70 sm:divide-y-0">
                      {allies.map((ally, idx) => (
                        <div
                          key={`${round}-ally-${idx}`}
                          className="grid grid-cols-12 sm:grid-cols-[1.55fr_0.85fr_0.85fr_0.85fr_36px] gap-1.5 py-2 sm:py-0 sm:mb-1.5 items-end"
                        >
                        <div className="col-span-10 sm:col-span-1 order-1">
                          <label className={`${idx === 0 ? "block" : "block sm:hidden"} text-[#64748b] dark:text-slate-400 text-[11.5px] mb-[3px]`}>
                            {t("gvg_name", "Tên")}
                          </label>
                          <SearchableSelectInput
                            type="character"
                            characters={characters}
                            bonds={bonds}
                            value={ally.name}
                            placeholder={t("gvg_name", "Tên")}
                            className="w-full min-h-[38px] border border-[#d5dde8] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-[9px] px-2 py-[7px] text-[13.5px] outline-none focus:border-[#60a5fa] dark:focus:border-cyan-400 focus:ring-2 focus:ring-blue-100 dark:focus:ring-cyan-950/50 transition"
                            onChange={(val) => {
                              const newArr = [...allies];
                              newArr[idx] = { ...newArr[idx], name: val };
                              updateAllies(newArr);
                            }}
                            onKeyDown={handleEnterKey}
                          />
                        </div>

                        <div className="col-span-4 sm:col-span-1 order-3 sm:order-2">
                          <label className={`${idx === 0 ? "block" : "block sm:hidden"} text-[#64748b] dark:text-slate-400 text-[11.5px] mb-[3px]`}>
                            {t("gvg_speed", "Tốc độ")}
                          </label>
                          <input
                            onKeyDown={handleEnterKey}
                            type="number"
                            placeholder={isVi ? "VD: 135" : "e.g. 135"}
                            className="w-full min-h-[38px] border border-[#d5dde8] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-[9px] px-2 py-[7px] text-[13.5px] outline-none focus:border-[#60a5fa] dark:focus:border-cyan-400 focus:ring-2 focus:ring-blue-100 dark:focus:ring-cyan-950/50 transition"
                            value={ally.speed}
                            onChange={(e) => {
                              const newArr = [...allies];
                              newArr[idx] = { ...newArr[idx], speed: e.target.value };
                              updateAllies(newArr);
                            }}
                          />
                        </div>

                        <div className="col-span-4 sm:col-span-1 order-4 sm:order-3">
                          <label className={`${idx === 0 ? "block" : "block sm:hidden"} text-[#64748b] dark:text-slate-400 text-[11.5px] mb-[3px] whitespace-nowrap`}>
                            {t("gvg_ag_bonus", "%Ag bonus")}
                          </label>
                          <input
                            onKeyDown={handleEnterKey}
                            type="number"
                            min="0"
                            max="5"
                            placeholder="0~5"
                            className="w-full min-h-[38px] border border-[#d5dde8] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-[9px] px-2 py-[7px] text-[13.5px] outline-none focus:border-[#60a5fa] dark:focus:border-cyan-400 focus:ring-2 focus:ring-blue-100 dark:focus:ring-cyan-950/50 transition"
                            value={ally.start}
                            onChange={(e) => {
                              const newArr = [...allies];
                              newArr[idx] = { ...newArr[idx], start: clampAg(e.target.value) };
                              updateAllies(newArr);
                            }}
                          />
                        </div>

                        <div className="col-span-4 sm:col-span-1 order-5 sm:order-4">
                          <label className={`${idx === 0 ? "block" : "block sm:hidden"} text-[#64748b] dark:text-slate-400 text-[11.5px] mb-[3px] whitespace-nowrap`}>
                            {t("gvg_ag_main", "Ag chính")}
                          </label>
                          <input
                            onKeyDown={handleEnterKey}
                            type="number"
                            placeholder="101"
                            className="w-full min-h-[38px] border border-[#d5dde8] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-[9px] px-2 py-[7px] text-[13.5px] outline-none focus:border-[#60a5fa] dark:focus:border-cyan-400 focus:ring-2 focus:ring-blue-100 dark:focus:ring-cyan-950/50 transition"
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
                          className="col-span-2 sm:col-span-1 order-2 sm:order-5 justify-self-end sm:justify-self-auto bg-[#fee2e2] text-[#991b1b] hover:bg-red-200 dark:bg-rose-950/60 dark:text-rose-300 dark:hover:bg-rose-900/60 h-[38px] w-[38px] sm:h-[36px] sm:w-[36px] flex items-center justify-center rounded-[9px] transition"
                        >
                          <X size={16} />
                        </button>
                      </div>
                    ))}
                    </div>
                  </div>

                  {/* Phe địch của vòng (ngăn cách phẳng bằng đường kẻ ngang trên mobile) */}
                  <div className="flex flex-col min-w-0 pt-3 border-t border-slate-200/80 dark:border-slate-800 lg:border-t-0 lg:pt-0">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-[12px] font-extrabold text-[#b91c1c] bg-[#fee2e2] dark:text-rose-300 dark:bg-rose-950/70 dark:border dark:border-rose-900/50 px-2.5 py-0.5 rounded-md">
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
                        className="min-h-[32px] text-[#334155] bg-[#e5e7eb] hover:bg-gray-300 dark:text-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 px-2.5 py-1 rounded-md text-[11px] font-bold flex items-center gap-1"
                      >
                        <Plus size={12} /> {isVi ? "Dòng" : "Row"}
                      </button>
                    </div>

                    <div className="divide-y divide-slate-100 dark:divide-slate-800/70 sm:divide-y-0">
                    {enemies.map((enemy, idx) => (
                      <div key={`${round}-enemy-${idx}`} className="py-2 sm:py-0 sm:mb-1.5">
                        <div className="grid grid-cols-12 sm:grid-cols-[1.5fr_1fr_1fr_36px] gap-1.5 items-end">
                          <div className="col-span-10 sm:col-span-1 order-1">
                            <label className={`${idx === 0 ? "block" : "block sm:hidden"} text-[#64748b] dark:text-slate-400 text-[11.5px] mb-[3px]`}>
                              {t("gvg_name", "Tên")}
                            </label>
                            <SearchableSelectInput
                              type="character"
                              characters={characters}
                              bonds={bonds}
                              value={enemy.name}
                              placeholder={isVi ? "Tên địch" : "Enemy hero"}
                              className="w-full min-h-[38px] border border-[#d5dde8] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-[9px] px-2 py-[7px] text-[13.5px] outline-none focus:border-[#60a5fa] dark:focus:border-cyan-400 focus:ring-2 focus:ring-blue-100 dark:focus:ring-cyan-950/50 transition"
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
                            <label className={`${idx === 0 ? "block" : "block sm:hidden"} text-[#64748b] dark:text-slate-400 text-[11.5px] mb-[3px] whitespace-nowrap`}>
                              {t("gvg_ag_bonus", "%Ag bonus")}
                            </label>
                            <input
                              onKeyDown={handleEnterKey}
                              type="number"
                              min="0"
                              max="5"
                              placeholder="0~5"
                              className="w-full min-h-[38px] border border-[#d5dde8] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-[9px] px-2 py-[7px] text-[13.5px] outline-none focus:border-[#60a5fa] dark:focus:border-cyan-400 focus:ring-2 focus:ring-blue-100 dark:focus:ring-cyan-950/50 transition"
                              value={enemy.start}
                              onChange={(e) => {
                                const newArr = [...enemies];
                                newArr[idx] = { ...newArr[idx], start: clampAg(e.target.value) };
                                updateEnemiesAndExtras(newArr);
                              }}
                            />
                          </div>

                          <div className="col-span-6 sm:col-span-1 order-4 sm:order-3">
                            <label className={`${idx === 0 ? "block" : "block sm:hidden"} text-[#64748b] dark:text-slate-400 text-[11.5px] mb-[3px] whitespace-nowrap`}>
                              {t("gvg_ag_main", "Ag chính")}
                            </label>
                            <input
                              onKeyDown={handleEnterKey}
                              type="number"
                              placeholder="101"
                              className="w-full min-h-[38px] border border-[#d5dde8] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-[9px] px-2 py-[7px] text-[13.5px] outline-none focus:border-[#60a5fa] dark:focus:border-cyan-400 focus:ring-2 focus:ring-blue-100 dark:focus:ring-cyan-950/50 transition"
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
                            className="col-span-2 sm:col-span-1 order-2 sm:order-4 justify-self-end sm:justify-self-auto bg-[#fee2e2] text-[#991b1b] hover:bg-red-200 dark:bg-rose-950/60 dark:text-rose-300 dark:hover:bg-rose-900/60 h-[38px] w-[38px] sm:h-[36px] sm:w-[36px] flex items-center justify-center rounded-[9px] transition"
                          >
                            <X size={16} />
                          </button>
                        </div>
                      </div>
                    ))}
                    </div>
                  </div>
                </div>
              )}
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
                  placeholder="HP"
                  className="w-full border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded p-1 text-[11px] text-center outline-none focus:border-blue-300 dark:focus:border-cyan-400"
                  value={extra.hp}
                  onChange={(e) => updateExtra({ ...extra, hp: e.target.value })}
                />
              </td>
              <td className="p-1.5 text-center">
                <input
                  type="checkbox"
                  className="w-[17px] h-[17px] accent-[#2563eb] dark:accent-cyan-500"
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

          return (
            <div
              key={`${round}-mob-res-${i}`}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-3 space-y-2.5 text-xs"
            >
              {/* Top Row: Hero Name + Predicted Speed Badge */}
              <div className="flex items-center justify-between gap-2">
                <span className="font-black text-sm text-slate-900 dark:text-white truncate">
                  {r.enemy}
                </span>
                <span className="inline-flex items-center gap-1 font-black text-[#9a3412] dark:text-amber-300 bg-[#fed7aa] dark:bg-amber-950/80 border border-[#fb923c] dark:border-amber-700/60 rounded-lg px-2 py-0.5 text-xs shrink-0">
                  <span>{isVi ? "Dự đoán:" : "Pred:"}</span>
                  <span>{Number.isFinite(r.mode) ? r.mode.toFixed(0) : "NaN"}</span>
                </span>
              </div>

              {/* Stats Row: Min / Max / Avg / Guaranteed 1st */}
              <div className="grid grid-cols-4 gap-1.5 text-center rounded-lg bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 p-2">
                <div>
                  <span className="text-[10px] text-slate-400 block">Min</span>
                  <span className="font-bold text-slate-700 dark:text-slate-200">
                    {r.min.toFixed(1)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Max</span>
                  <span className="font-bold text-slate-700 dark:text-slate-200">
                    {r.max.toFixed(1)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">
                    {isVi ? "TB" : "Avg"}
                  </span>
                  <span className="font-bold text-slate-700 dark:text-slate-200">
                    {r.mean.toFixed(1)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-[#1d4ed8] dark:text-cyan-400 font-semibold block truncate">
                    {isVi ? "Đi trước" : "1st Spd"}
                  </span>
                  <span className="font-black text-[#1d4ed8] dark:text-cyan-300">
                    {r.allyMin.toFixed(1)}
                  </span>
                </div>
              </div>

              {/* Extra Inputs Row: Bond, HP, Immunity */}
              <div className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-6">
                  <SearchableSelectInput
                    type="bond"
                    characters={characters}
                    bonds={getCompatibleBonds(r.enemy)}
                    allBonds={bonds}
                    value={extra.bond}
                    placeholder="Bond"
                    className="w-full min-h-[36px] border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-lg px-2 py-1 text-[11px] outline-none focus:border-blue-300 dark:focus:border-cyan-400"
                    onChange={(val) => updateExtra({ ...extra, bond: val })}
                  />
                </div>
                <div className="col-span-3">
                  <input
                    type="text"
                    placeholder="HP"
                    className="w-full min-h-[36px] border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-lg px-2 py-1 text-[11px] text-center outline-none focus:border-blue-300 dark:focus:border-cyan-400"
                    value={extra.hp}
                    onChange={(e) => updateExtra({ ...extra, hp: e.target.value })}
                  />
                </div>
                <label className="col-span-3 min-h-[36px] flex items-center justify-end gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    className="w-[17px] h-[17px] accent-[#2563eb] dark:accent-cyan-500"
                    checked={extra.hasImmunity}
                    onChange={(e) => updateExtra({ ...extra, hasImmunity: e.target.checked })}
                  />
                  <span>{isVi ? "Miễn" : "Imm"}</span>
                </label>
              </div>
            </div>
          );
        };

        return (
          <div className="flex flex-col gap-3">
            {/* 1. Khối Team Trên & Khối Team Dưới */}
            {renderRoundSection("top")}
            {renderRoundSection("bottom")}

            {/* 2. Thanh Nút Hành Động Phía Dưới Vùng Nhập Liệu (Lưới đều trên Mobile) */}
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:justify-end items-center gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={handleCalculate}
                disabled={isCalculating}
                className="min-h-[40px] flex items-center justify-center bg-[#2563eb] hover:bg-blue-700 dark:bg-cyan-600 dark:hover:bg-cyan-500 text-white px-4 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap disabled:opacity-50"
              >
                {isCalculating
                  ? isVi
                    ? "Đang tính..."
                    : "Calculating..."
                  : t("gvg_calculate", "Tính Tốc Độ")}
              </button>

              <button
                type="button"
                onClick={handleCopyTable}
                className={`min-h-[40px] flex items-center justify-center gap-1 px-3.5 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                  isCopied
                    ? "bg-emerald-500 text-white"
                    : "bg-[#e5e7eb] hover:bg-gray-300 text-[#334155] dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200"
                }`}
              >
                {isCopied ? <Check size={14} /> : <Copy size={14} />}
                <span>
                  {isCopied ? t("codes_copied", "✓ Đã chép") : t("gvg_copy_table", "Copy bảng")}
                </span>
              </button>

              {currentUser && (
                <button
                  type="button"
                  onClick={handleSaveTelemetry}
                  disabled={isSavingTelemetry}
                  className="col-span-2 sm:col-span-1 min-h-[40px] flex items-center justify-center gap-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300/80 dark:bg-amber-500/15 dark:hover:bg-amber-500/25 dark:text-amber-300 dark:border-amber-500/35 px-3.5 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap disabled:opacity-50"
                >
                  {isSavingTelemetry ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <CloudUpload size={14} />
                  )}
                  <span>{t("gvg_save_telemetry", "Lưu thực chiến")}</span>
                </button>
              )}
            </div>

            {/* 3. BẢNG KẾT QUẢ DỰ ĐOÁN (Desktop Table + Mobile Vertical Cards) */}
            <div className="mt-1 border-t border-gray-200 dark:border-slate-800 pt-3">
              <h3 className="text-[14px] font-bold text-[#1e3a8a] dark:text-cyan-400 mb-2">
                {t("gvg_results_title", "Bảng kết quả dự đoán tốc độ")}
              </h3>

              {/* Mobile View (< md): Vertical Result Cards */}
              <div className="block md:hidden space-y-2.5">
                {data.topResults.length === 0 && data.bottomResults.length === 0 ? (
                  <div className="py-5 text-center text-xs text-gray-400 dark:text-slate-500 italic rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
                    {isVi
                      ? 'Chưa có kết quả. Vui lòng nhập dữ liệu và nhấn "Tính Tốc Độ".'
                      : 'No results yet. Enter stats and click "Calculate".'}
                  </div>
                ) : (
                  <>
                    {data.topResults.length > 0 && (
                      <div className="space-y-2">
                        <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#1d4ed8] dark:text-cyan-400 px-1">
                          {t("gvg_team_top", "Team trên")}
                        </div>
                        {data.topResults.map((r, i) => renderMobileResultCard(r, i, "top"))}
                      </div>
                    )}
                    {data.bottomResults.length > 0 && (
                      <div className="space-y-2 pt-1">
                        <div className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 px-1">
                          {t("gvg_team_bottom", "Team dưới")}
                        </div>
                        {data.bottomResults.map((r, i) => renderMobileResultCard(r, i, "bottom"))}
                      </div>
                    )}
                  </>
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
  const [collapsedTowerIds, setCollapsedTowerIds] = useState<TowerId[]>([]);
  const [towersData, setTowersData] = useState<Record<TowerId, TowerData>>({
    top: createDefaultTowerData(),
    mid: createDefaultTowerData(),
    bot: createDefaultTowerData(),
    main: createDefaultTowerData(),
  });
  const [isStorageHydrated, setIsStorageHydrated] = useState(false);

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
          collapsedTowerIds,
          towersData,
        })
      );
    } catch (e) {
      console.error("Lỗi lưu sessionStorage GVG:", e);
    }
  }, [isStorageHydrated, openTowerIds, collapsedTowerIds, towersData]);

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
        newAllies[i] = { name, start: "", end: "101", speed: "" };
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

  // Tính tất cả các tháp đang mở
  const handleCalculateAll = () => {
    let anyCalculated = false;
    const newTowersData = { ...towersData };

    openTowerIds.forEach((tId) => {
      const tData = newTowersData[tId];
      if (!tData) return;

      const validTopAllies = tData.topAllies
        .map((a) => ({ ...a, start: Number(a.start), end: Number(a.end), speed: Number(a.speed) }))
        .filter((a) => a.end > 0 && a.speed > 0);
      const validTopEnemies = tData.topEnemies
        .map((e) => ({ ...e, start: Number(e.start), end: Number(e.end) }))
        .filter((e) => e.end > 0);
      const validBottomAllies = tData.bottomAllies
        .map((a) => ({ ...a, start: Number(a.start), end: Number(a.end), speed: Number(a.speed) }))
        .filter((a) => a.end > 0 && a.speed > 0);
      const validBottomEnemies = tData.bottomEnemies
        .map((e) => ({ ...e, start: Number(e.start), end: Number(e.end) }))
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

    openTowerIds.forEach((tId) => {
      const towerObj = ALL_TOWERS.find((tw) => tw.id === tId);
      const tData = towersData[tId];
      if (!towerObj || !tData) return;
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
        <div className="fixed bottom-6 right-6 z-50 animate-in fade-in slide-in-from-bottom-5 duration-300">
          <div
            className={`flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-xl text-xs font-bold border backdrop-blur-md ${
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
        <div className="mb-4 p-3 sm:p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 dark:border-amber-500/20 animate-in fade-in duration-200">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-amber-500 text-white shrink-0 mt-0.5">
                <Zap size={18} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  {isVi
                    ? "Điều Phối Đội Hình Chiến Thuật Từ PvP Matchup"
                    : "Quick Formation Dispatch from PvP Matchup"}
                </h3>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs mt-1 text-slate-600 dark:text-slate-300">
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
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
              {/* Chọn Tháp */}
              <select
                value={dispatchTower}
                onChange={(e) => setDispatchTower(e.target.value as TowerId)}
                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-200"
              >
                {ALL_TOWERS.map((tw) => (
                  <option key={tw.id} value={tw.id}>
                    {isVi ? tw.name : tw.nameEn}
                  </option>
                ))}
              </select>

              {/* Chọn Vòng */}
              <select
                value={dispatchRound}
                onChange={(e) => setDispatchRound(e.target.value as "top" | "bottom")}
                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-200"
              >
                <option value="top">{t("gvg_team_top", "Team trên")}</option>
                <option value="bottom">{t("gvg_team_bottom", "Team dưới")}</option>
              </select>

              <button
                type="button"
                onClick={handleApplyDispatch}
                className="min-h-[38px] flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-xs transition-all active:scale-95"
              >
                <Check size={14} />
                <span>{isVi ? "Điền vào bảng" : "Apply to Tower"}</span>
              </button>

              <button
                type="button"
                onClick={() => setIsDispatchDismissed(true)}
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                title={isVi ? "Bỏ qua" : "Dismiss"}
              >
                <X size={16} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOP HEADER & THANH ĐIỀU KHIỂN THÁP */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end mb-4 gap-3">
        <div>
          <h1 className="text-[19px] sm:text-[20px] m-0 tracking-tight font-bold text-[#172033] dark:text-white flex items-center gap-2">
            {t("gvg_title", "Ark Re:Code GVG - Tính tốc độ")}
          </h1>
          <p className="text-[#64748b] dark:text-slate-400 text-[13px] m-0 mt-[3px]">
            {t("gvg_subtitle", "Tính độc lập 4 cụm Tháp. Thuật toán mô phỏng Monte Carlo trực tiếp trên trình duyệt.")}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full lg:w-auto">
          <button
            type="button"
            onClick={handleCalculateAll}
            className="min-h-[40px] flex items-center justify-center bg-[#2563eb] hover:bg-blue-700 dark:bg-cyan-600 dark:hover:bg-cyan-500 text-white font-bold px-3 py-1.5 rounded-lg text-xs whitespace-nowrap"
          >
            {t("gvg_calc_all", "Tính tất cả")}
          </button>
          <button
            type="button"
            onClick={handleCopyAllTables}
            className="min-h-[40px] flex items-center justify-center bg-[#e5e7eb] hover:bg-gray-300 text-[#334155] dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 font-bold px-3 py-1.5 rounded-lg text-xs whitespace-nowrap"
          >
            {t("gvg_copy_all", "Copy tất cả bảng")}
          </button>
        </div>
      </div>

      {/* THANH CHỌN 4 THÁP RÕ RÀNG (THÁP TRÊN, THÁP GIỮA, THÁP DƯỚI, NHÀ CHÍNH) */}
      <div className="p-2.5 mb-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full">
          {ALL_TOWERS.map((tower) => {
            const isOpen = openTowerIds.includes(tower.id);
            const towerLabel = isVi ? tower.name : tower.nameEn;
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
                    ? "bg-[#2563eb] text-white border-transparent dark:bg-cyan-600"
                    : "bg-slate-50 dark:bg-slate-950/60 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                {isOpen ? <Check size={14} className="shrink-0" /> : <Plus size={14} className="shrink-0" />}
                <span className="truncate">{towerLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* DANH SÁCH CÁC THÁP ĐANG MỞ */}
      {openTowerIds.length === 0 ? (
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
                onClick={() => setOpenTowerIds([tw.id])}
                className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold bg-[#2563eb] hover:bg-blue-700 text-white transition-all shadow-xs"
              >
                + {isVi ? `Mở ${tw.name}` : `Open ${tw.nameEn}`}
              </button>
            ))}
          </div>
        </div>
      ) : (
        openTowerIds.map((towerId) => {
          const towerObj = ALL_TOWERS.find((t) => t.id === towerId);
          if (!towerObj) return null;

          const data = towersData[towerId] || createDefaultTowerData();
          const isCollapsed = collapsedTowerIds.includes(towerId);

          return (
            <TowerCard
              key={towerId}
              tower={towerObj}
              data={data}
              isCollapsed={isCollapsed}
              currentUser={currentUser}
              characters={characters}
              bonds={bonds}
              telemetryStats={telemetryStats}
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
          );
        })
      )}
    </div>
  );
}
