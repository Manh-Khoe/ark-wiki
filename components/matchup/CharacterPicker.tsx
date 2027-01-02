"use client";

import React, { useState, useMemo, useEffect } from "react";
import {
  Character,
  REAL_CHARACTERS,
  getElementConfig,
} from "@/data/mockCharacters";
import { supabase, isSupabaseConfigured, matchesVietnameseSearch } from "@/utils/supabase";
import CharacterCard from "./CharacterCard";
import { Search, RotateCcw } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";

interface CharacterPickerProps {
  onQuickSelect?: (character: Character) => void;
  selectedEnemyIds?: string[];
  selectedAllyIds?: string[];
  activePickingSide?: "enemy" | "ally";
}

interface ElementFilterItem {
  key: string;
  label: string;
  iconPath: string;
  activeClass: string;
  hoverClass: string;
}

interface RoleFilterItem {
  key: string;
  label: string;
  iconPath: string;
  activeClass: string;
  hoverClass: string;
}

// Cấu hình đường dẫn ảnh hệ (Dễ dàng thay đổi nếu bạn đổi tên file/đuôi file)
const ELEMENT_FILTERS: ElementFilterItem[] = [
  {
    key: "Flame",
    label: "Hỏa",
    iconPath: "/icons/flame.png",
    activeClass: "border-red-500 ring-2 ring-red-500 shadow-md shadow-red-500/30 scale-105 bg-red-500/10",
    hoverClass: "hover:border-red-400 hover:bg-red-500/10",
  },
  {
    key: "Water",
    label: "Thủy",
    iconPath: "/icons/water.png",
    activeClass: "border-sky-500 ring-2 ring-sky-500 shadow-md shadow-sky-500/30 scale-105 bg-sky-500/10",
    hoverClass: "hover:border-sky-400 hover:bg-sky-500/10",
  },
  {
    key: "Nature",
    label: "Mộc",
    iconPath: "/icons/nature.png",
    activeClass: "border-emerald-500 ring-2 ring-emerald-500 shadow-md shadow-emerald-500/30 scale-105 bg-emerald-500/10",
    hoverClass: "hover:border-emerald-400 hover:bg-emerald-500/10",
  },
  {
    key: "Light",
    label: "Quang",
    iconPath: "/icons/light.png",
    activeClass: "border-amber-400 ring-2 ring-amber-400 shadow-md shadow-amber-400/30 scale-105 bg-amber-400/10",
    hoverClass: "hover:border-amber-400 hover:bg-amber-400/10",
  },
  {
    key: "Dark",
    label: "Ám",
    iconPath: "/icons/dark.png",
    activeClass: "border-purple-500 ring-2 ring-purple-500 shadow-md shadow-purple-500/30 scale-105 bg-purple-600/10",
    hoverClass: "hover:border-purple-400 hover:bg-purple-600/10",
  },
];

// Cấu hình đường dẫn ảnh vai trò (Dễ dàng thay đổi nếu bạn đổi tên file/đuôi file)
const ROLE_FILTERS: RoleFilterItem[] = [
  {
    key: "Defender",
    label: "Defender",
    iconPath: "/icons/defender.png",
    activeClass: "bg-blue-500/20 border-blue-500 ring-2 ring-blue-500 shadow-md shadow-blue-500/30 scale-105",
    hoverClass: "hover:border-blue-400 hover:bg-blue-500/10",
  },
  {
    key: "Warrior",
    label: "Warrior",
    iconPath: "/icons/warrior.png",
    activeClass: "bg-rose-500/20 border-rose-500 ring-2 ring-rose-500 shadow-md shadow-rose-500/30 scale-105",
    hoverClass: "hover:border-rose-400 hover:bg-rose-500/10",
  },
  {
    key: "Vanguard",
    label: "Vanguard",
    iconPath: "/icons/vanguard.png",
    activeClass: "bg-amber-500/20 border-amber-500 ring-2 ring-amber-500 shadow-md shadow-amber-500/30 scale-105",
    hoverClass: "hover:border-amber-400 hover:bg-amber-500/10",
  },
  {
    key: "Sniper",
    label: "Sniper",
    iconPath: "/icons/sniper.png",
    activeClass: "bg-red-500/20 border-red-500 ring-2 ring-red-500 shadow-md shadow-red-500/30 scale-105",
    hoverClass: "hover:border-red-400 hover:bg-red-500/10",
  },
  {
    key: "Caster",
    label: "Caster",
    iconPath: "/icons/caster.png",
    activeClass: "bg-purple-500/20 border-purple-500 ring-2 ring-purple-500 shadow-md shadow-purple-500/30 scale-105",
    hoverClass: "hover:border-purple-400 hover:bg-purple-500/10",
  },
  {
    key: "Medic",
    label: "Medic",
    iconPath: "/icons/medic.png",
    activeClass: "bg-emerald-500/20 border-emerald-500 ring-2 ring-emerald-500 shadow-md shadow-emerald-500/30 scale-105",
    hoverClass: "hover:border-emerald-400 hover:bg-emerald-500/10",
  },
];

export default function CharacterPicker({
  onQuickSelect,
  selectedEnemyIds = [],
  selectedAllyIds = [],
  activePickingSide,
}: CharacterPickerProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedElement, setSelectedElement] = useState<string>("ALL");
  const [selectedRole, setSelectedRole] = useState<string>("ALL");
  const [selectedStar, setSelectedStar] = useState<number | "ALL">("ALL");
  const [availableCharacters, setAvailableCharacters] =
    useState<Character[]>(REAL_CHARACTERS);

  useEffect(() => {
    if (!isSupabaseConfigured) return;

    const normalizeDbElement = (el?: string | null): Character["element"] => {
      const val = (el || "").toLowerCase().trim();
      if (val === "fire" || val === "flame" || val === "hỏa") return "Flame";
      if (val === "water" || val === "thủy") return "Water";
      if (val === "nature" || val === "wind" || val === "earth" || val === "mộc") return "Nature";
      if (val === "light" || val === "quang") return "Light";
      if (val === "dark" || val === "ám") return "Dark";
      return "Flame";
    };

    supabase
      .from("master_characters")
      .select("id, name, element, role, avatar_url, is_active, rarity")
      .order("name", { ascending: true })
      .then(({ data }) => {
        if (!data || data.length === 0) return;

        const dbById = new Map<string, any>();
        const dbByName = new Map<string, any>();
        data.forEach((row) => {
          dbById.set(row.id.toLowerCase().trim(), row);
          dbByName.set(row.name.toLowerCase().trim(), row);
        });

        const merged: Character[] = [];
        const seenNames = new Set<string>();

        REAL_CHARACTERS.forEach((rc) => {
          const dbRow =
            dbById.get(rc.id.toLowerCase().trim()) ||
            dbByName.get(rc.name.toLowerCase().trim());

          if (dbRow && dbRow.is_active === false) {
            seenNames.add(rc.name.toLowerCase().trim());
            return;
          }

          const dbRarity = Number(dbRow?.rarity);
          const effectiveRarity = [3, 4, 5].includes(dbRarity)
            ? dbRarity
            : rc.rarity ?? rc.stars ?? 5;

          merged.push({
            ...rc,
            element: dbRow?.element ? normalizeDbElement(dbRow.element) : rc.element,
            role: (dbRow?.role || rc.role) as Character["role"],
            avatarUrl: dbRow?.avatar_url || rc.avatarUrl,
            stars: effectiveRarity,
            rarity: effectiveRarity,
          });
          seenNames.add(rc.name.toLowerCase().trim());
        });

        data.forEach((row) => {
          if (row.is_active === false) return;
          const normName = row.name.toLowerCase().trim();
          if (seenNames.has(normName)) return;
          seenNames.add(normName);
          const dbRarity = Number(row.rarity);
          const rowRarity = [3, 4, 5].includes(dbRarity) ? dbRarity : 5;
          merged.push({
            id: row.id,
            name: row.name,
            element: normalizeDbElement(row.element),
            role: (row.role || "Warrior") as Character["role"],
            stars: rowRarity,
            rarity: rowRarity,
            avatarUrl: row.avatar_url || undefined,
          });
        });

        setAvailableCharacters(merged);
      });
  }, []);

  const filteredCharacters = useMemo(() => {
    return availableCharacters.filter((char) => {
      const matchName = matchesVietnameseSearch(char.name, searchTerm);
      const charElLabel = getElementConfig(char.element).label;
      const matchElement =
        selectedElement === "ALL" ||
        char.element === selectedElement ||
        charElLabel === selectedElement;
      const matchRole =
        selectedRole === "ALL" || char.role === selectedRole;
      const charStars = Number(char.rarity ?? char.stars ?? 5);
      const matchStar = selectedStar === "ALL" || charStars === selectedStar;
      return matchName && matchElement && matchRole && matchStar;
    });
  }, [availableCharacters, searchTerm, selectedElement, selectedRole, selectedStar]);

  const handleResetFilters = () => {
    setSearchTerm("");
    setSelectedElement("ALL");
    setSelectedRole("ALL");
    setSelectedStar("ALL");
  };

  const handleToggleElement = (key: string) => {
    setSelectedElement((prev) => (prev === key ? "ALL" : key));
  };

  const handleToggleRole = (key: string) => {
    setSelectedRole((prev) => (prev === key ? "ALL" : key));
  };

  const handleToggleStar = (star: number) => {
    setSelectedStar((prev) => (prev === star ? "ALL" : star));
  };

  const isFiltered =
    searchTerm !== "" || selectedElement !== "ALL" || selectedRole !== "ALL" || selectedStar !== "ALL";
  const { language, t } = useLanguage();
  const isVi = language === "vi";

  return (
    <div className="w-full space-y-4">
      {/* Control Bar: Visual Icon Filter Toolbar - Gọn gàng trên cùng 1 hàng */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 sm:p-3">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2">
          {/* 1. Search Box */}
          <div className="relative w-full sm:w-48 md:w-56 lg:w-64 shrink-0">
            <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              enterKeyHint="search"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  e.currentTarget.blur();
                }
              }}
              placeholder={isVi ? "Tìm kiếm nhân vật..." : "Search hero..."}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-9 pr-3 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none transition focus:border-cyan-500 dark:focus:border-cyan-400"
            />
          </div>

          {/* 2. ALL (Tất cả) Button */}
          <button
            type="button"
            onClick={() => {
              setSelectedElement("ALL");
              setSelectedRole("ALL");
              setSelectedStar("ALL");
            }}
            className={`h-10 px-3.5 rounded-xl text-xs font-bold transition-all duration-150 flex items-center justify-center border select-none shrink-0 ${
              selectedElement === "ALL" && selectedRole === "ALL" && selectedStar === "ALL"
                ? "bg-cyan-500 text-white border-cyan-500 shadow-sm shadow-cyan-500/30 scale-105 ring-2 ring-cyan-400/40"
                : "bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700/80 hover:bg-slate-100 dark:hover:bg-slate-700 hover:scale-105 active:scale-95"
            }`}
            title={isVi ? "Xem tất cả nhân vật" : "Show all heroes"}
          >
            ALL
          </button>

          {/* Separator Divider */}
          <div className="hidden sm:block h-6 w-[1px] bg-slate-200 dark:bg-slate-800" />

          {/* 3. Element (Hệ) Icon Buttons */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 shrink-0">
            {ELEMENT_FILTERS.map((el) => {
              const isActive = selectedElement === el.key;
              return (
                <button
                  key={el.key}
                  type="button"
                  onClick={() => handleToggleElement(el.key)}
                  className={`group relative flex h-8 w-8 sm:h-8.5 sm:w-8.5 items-center justify-center rounded-lg border transition-all duration-150 select-none ${
                    isActive
                      ? el.activeClass
                      : `border-transparent bg-white/90 dark:bg-slate-900/90 ${el.hoverClass} hover:scale-105 active:scale-95 shadow-xs`
                  }`}
                  title={isVi ? `Lọc theo Hệ: ${el.label}` : `Filter Element: ${el.key}`}
                  aria-label={isVi ? el.label : el.key}
                >
                  <img
                    src={el.iconPath}
                    alt={el.label}
                    width={24}
                    height={24}
                    className="w-5 h-5 sm:w-5.5 sm:h-5.5 transition-transform duration-150 group-hover:scale-110"
                    style={{ objectFit: "contain", imageRendering: "crisp-edges" }}
                  />
                </button>
              );
            })}
          </div>

          {/* Separator Divider */}
          <div className="hidden sm:block h-6 w-[1px] bg-slate-200 dark:bg-slate-800" />

          {/* 4. Role (Vai trò) Icon Buttons */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 shrink-0">
            {ROLE_FILTERS.map((r) => {
              const isActive = selectedRole === r.key;
              return (
                <button
                  key={r.key}
                  type="button"
                  onClick={() => handleToggleRole(r.key)}
                  className={`group relative flex h-8 w-8 sm:h-8.5 sm:w-8.5 items-center justify-center rounded-lg border transition-all duration-150 select-none ${
                    isActive
                      ? r.activeClass
                      : `border-transparent bg-white/90 dark:bg-slate-900/90 ${r.hoverClass} hover:scale-105 active:scale-95 shadow-xs`
                  }`}
                  title={isVi ? `Lọc theo Vai trò: ${r.label}` : `Filter Class: ${r.label}`}
                  aria-label={r.label}
                >
                  <img
                    src={r.iconPath}
                    alt={r.label}
                    width={24}
                    height={24}
                    className="w-5 h-5 sm:w-5.5 sm:h-5.5 dark:invert transition-transform duration-150 group-hover:scale-110"
                    style={{ objectFit: "contain", imageRendering: "crisp-edges" }}
                  />
                </button>
              );
            })}
          </div>

          {/* Separator Divider */}
          <div className="hidden sm:block h-6 w-[1px] bg-slate-200 dark:bg-slate-800" />

          {/* 5. Star Filter (5★ -> 4★ -> 3★ theo thứ tự từ cao xuống thấp) */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 shrink-0">
            {([5, 4, 3] as const).map((star) => {
              const isActive = selectedStar === star;
              return (
                <button
                  key={star}
                  type="button"
                  onClick={() => handleToggleStar(star)}
                  className={`flex h-8 w-8 sm:h-8.5 sm:w-8.5 items-center justify-center rounded-lg border text-xs font-bold transition-all duration-150 select-none ${
                    isActive
                      ? "border-amber-400 ring-2 ring-amber-400/50 bg-amber-400/20 text-amber-500 scale-105 shadow-md shadow-amber-400/20"
                      : "border-transparent bg-white/90 dark:bg-slate-900/90 text-slate-500 dark:text-slate-400 hover:border-amber-400/60 hover:bg-amber-400/10 hover:text-amber-500 hover:scale-105 active:scale-95 shadow-xs"
                  }`}
                  title={isVi ? `Lọc nhân vật ${star} sao` : `Filter ${star}-star heroes`}
                >
                  {star}★
                </button>
              );
            })}
          </div>

          {/* 6. Reset Filter Button */}
          {isFiltered && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-cyan-600 dark:hover:text-cyan-400 hover:border-cyan-500/40 active:scale-[0.98] transition-all flex items-center gap-1.5 select-none shrink-0"
              title={isVi ? "Xóa toàn bộ bộ lọc" : "Clear all filters"}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t("common_reset", "Đặt lại")}</span>
            </button>
          )}

          {/* 7. Counter (Tự động đẩy về bên phải hàng nếu còn chỗ) */}
          <div className="ml-auto text-right text-xs text-slate-500 dark:text-slate-400 font-medium shrink-0 self-center">
            <span>{isVi ? "Hiển thị: " : "Showing: "}</span>
            <b className="text-slate-900 dark:text-white font-bold">
              {filteredCharacters.length}
            </b>
            <span className="text-slate-400">/{REAL_CHARACTERS.length}</span>
          </div>
        </div>
      </div>

      {/* Character Grid (Image 4 Design Cards) */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-4 shadow-sm">
        {filteredCharacters.length === 0 ? (
          <div className="text-center py-12 text-sm text-slate-400 dark:text-slate-500">
            {isVi
              ? "Không tìm thấy nhân vật nào phù hợp với bộ lọc hiện tại."
              : "No heroes match your current filters."}
          </div>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-2 sm:gap-2.5 justify-items-center">
            {filteredCharacters.map((char) => {
              const inEnemy = selectedEnemyIds.includes(char.id);
              const inAlly = selectedAllyIds.includes(char.id);
              let statusBadge: string | null = null;
              let isTeamDuplicate = false;

              if (inEnemy && inAlly) {
                statusBadge = isVi ? "Đã chọn 2 phe" : "Both teams";
                isTeamDuplicate = true;
              } else if (inEnemy) {
                statusBadge = isVi ? "Đã chọn (Thủ)" : "Selected (Def)";
                isTeamDuplicate = activePickingSide === "enemy";
              } else if (inAlly) {
                statusBadge = isVi ? "Đã chọn (Công)" : "Selected (Atk)";
                isTeamDuplicate = activePickingSide === "ally";
              }

              return (
                <CharacterCard
                  key={char.id}
                  character={char}
                  onQuickSelect={onQuickSelect}
                  statusBadge={statusBadge}
                  isTeamDuplicate={isTeamDuplicate}
                  size="md"
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
