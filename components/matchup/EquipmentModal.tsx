"use client";

import React, { useState, useEffect } from "react";
import {
  Character,
  Bond,
  GearSet,
  BONDS,
  GEARS,
  getBondById,
  getGearById,
  getElementConfig,
} from "@/data/mockCharacters";
import { RoleIconBadge, ElementIconBadge } from "./CharacterCard";
import {
  X,
  Check,
  Layers,
  Trash2,
  Sparkles,
  Search,
  Users,
  Shield,
} from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  fetchCharacterEquipmentStats,
  getMasterCharacterRarities,
  CharacterEquipmentStats,
  supabase,
  isSupabaseConfigured,
} from "@/utils/supabase";

export interface ModalBondItem {
  id: string;
  name: string;
  name_vi?: string | null;
  class: string;
  thumbnailUrl?: string;
}

interface EquipmentModalProps {
  isOpen: boolean;
  character: Character | null;
  currentBond?: string | null;
  currentGears?: string[];
  onClose: () => void;
  onSave: (equipment: { bond: string | null; gears: string[] }) => void;
}

export default function EquipmentModal({
  isOpen,
  character,
  currentBond = null,
  currentGears = [],
  onClose,
  onSave,
}: EquipmentModalProps) {
  const { language, t, hideNsfwBonds } = useLanguage();
  const isVi = language === "vi";
  // Local state for editing inside modal (hooks MUST always run unconditionally at the top)
  const [selectedBond, setSelectedBond] = useState<string | null>(currentBond || null);
  const [selectedGears, setSelectedGears] = useState<string[]>(currentGears || []);
  const [activeTab, setActiveTab] = useState<"gear" | "bond">("gear");
  const [searchBondTerm, setSearchBondTerm] = useState("");
  const [equipmentStats, setEquipmentStats] = useState<CharacterEquipmentStats | null>(null);
  const [liveRarity, setLiveRarity] = useState<number | null>(null);
  const [bondsList, setBondsList] = useState<ModalBondItem[]>(() =>
    BONDS.map((b) => ({
      id: b.id,
      name: b.name,
      name_vi: null,
      class: b.class,
      thumbnailUrl: b.thumbnailUrl,
    }))
  );

  // Tải danh sách Bonds từ master_bonds (kèm cột name_vi, chỉ lấy Bond đang bật)
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    supabase
      .from("master_bonds")
      .select("id, name, name_vi, class, thumbnail_url, is_active")
      .order("name", { ascending: true })
      .then(({ data }) => {
        if (data && data.length > 0) {
          setBondsList(
            data
              .filter((b) => b.is_active !== false)
              .map((b) => ({
                id: b.id,
                name: b.name,
                name_vi: b.name_vi || null,
                class: b.class || "Any",
                thumbnailUrl: b.thumbnail_url || undefined,
              }))
          );
        }
      });
  }, []);

  // Synchronize internal state whenever modal opens or props change
  useEffect(() => {
    if (isOpen) {
      setSelectedBond(currentBond || null);
      setSelectedGears(currentGears || []);
      setActiveTab("gear");
      setSearchBondTerm("");
    }
  }, [isOpen, currentBond, currentGears]);

  // Fetch telemetry stats & live rarity safely when modal is open and character exists
  useEffect(() => {
    if (isOpen && character) {
      fetchCharacterEquipmentStats(character.name, character.id).then((stats) => {
        setEquipmentStats(stats);
      });
      getMasterCharacterRarities().then((map) => {
        const r =
          map[character.name.toLowerCase().trim()] ??
          (character.id ? map[character.id.toLowerCase().trim()] : undefined);
        setLiveRarity(r && [3, 4, 5].includes(r) ? r : null);
      });
    } else {
      setEquipmentStats(null);
      setLiveRarity(null);
    }
  }, [isOpen, character]);

  const displayRarity = liveRarity ?? character?.rarity ?? character?.stars ?? 5;

  // Calculate current slot usage (max 6)
  const usedSlots = selectedGears.reduce((total, gearId) => {
    const gear = getGearById(gearId);
    return total + (gear?.requires || 0);
  }, 0);
  const remainingSlots = 6 - usedSlots;

  // Lọc Bonds phù hợp với Role của nhân vật + "Any" (6 Class chuẩn Ark Re:Code)
  const charRole = (character?.role || "").trim().toLowerCase();
  const compatibleBonds = character
    ? bondsList.filter((bond) => {
        const bondClass = (bond.class || "").trim().toLowerCase();
        if (bondClass === "any") return true;
        if (charRole.includes("defen") && bondClass.includes("defen")) return true;
        if (charRole.includes("warrior") && bondClass.includes("warrior")) return true;
        if (charRole.includes("vanguard") && bondClass.includes("vanguard")) return true;
        if (charRole.includes("sniper") && bondClass.includes("sniper")) return true;
        if (charRole.includes("caster") && bondClass.includes("caster")) return true;
        if (charRole.includes("medic") && bondClass.includes("medic")) return true;
        return false;
      })
    : [];

  // Lọc kép: Thỏa mãn Role + Chứa từ khóa tìm kiếm (lọc cả tiếng Anh và tiếng Việt)
  const filteredBonds = compatibleBonds.filter((bond) => {
    if (!searchBondTerm.trim()) return true;
    const term = searchBondTerm.trim().toLowerCase();
    const matchEn = bond.name.toLowerCase().includes(term);
    const matchVi = bond.name_vi ? bond.name_vi.toLowerCase().includes(term) : false;
    return matchEn || matchVi;
  });

  // Handle adding a gear set
  const handleAddGear = (gear: GearSet) => {
    if (gear.requires > remainingSlots) return;

    // Set 4 món chỉ được chọn tối đa 1 lần
    if (gear.requires === 4 && selectedGears.includes(gear.id)) {
      return;
    }

    // Set 2 món tối đa 3 lần (tổng 6 slots)
    const existingCount = selectedGears.filter((id) => id === gear.id).length;
    if (gear.requires === 2 && existingCount >= 3) {
      return;
    }

    setSelectedGears([...selectedGears, gear.id]);
  };

  // Handle removing one instance of gear set
  const handleRemoveGear = (indexToRemove: number) => {
    setSelectedGears(selectedGears.filter((_, idx) => idx !== indexToRemove));
  };

  // Reset all gears
  const handleResetGears = () => {
    setSelectedGears([]);
  };

  // Save handler
  const handleConfirm = () => {
    onSave({
      bond: selectedBond,
      gears: selectedGears,
    });
    onClose();
  };

  const fourPieceGears = GEARS.filter((g) => g.requires === 4);
  const twoPieceGears = GEARS.filter((g) => g.requires === 2);
  const activeBondData = getBondById(selectedBond);

  // Safe early return AFTER all hooks and derived variables have executed
  if (!isOpen || !character) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with Character Info */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
          <div className="flex items-center gap-3.5">
            {/* Character Avatar Miniature */}
            <div className="relative h-12 w-12 rounded-lg overflow-hidden border border-slate-300 dark:border-slate-700 bg-slate-900 shrink-0">
              {character.avatarUrl || character.name ? (
                <img
                  src={character.avatarUrl || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(character.name)}`}
                  alt={character.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="h-full w-full bg-slate-800" />
              )}
              <RoleIconBadge role={character.role} />
              <ElementIconBadge element={character.element} />
            </div>

            <div>
              <div className="flex items-center flex-wrap gap-1.5 sm:gap-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {character.name}
                </h3>
                <span
                  className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${
                    displayRarity === 5
                      ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30"
                      : displayRarity === 4
                      ? "bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/30"
                      : "bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30"
                  }`}
                >
                  {displayRarity}★
                </span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  {character.role}
                </span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-700 dark:text-cyan-400 border border-cyan-500/20">
                  {isVi ? `Hệ ${getElementConfig(character.element).label}` : character.element}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isVi ? "Thiết lập Bond & Gear" : "Configure Bond & Gear"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Khung Gợi ý Build Meta: Chỉ hiển thị khi có dữ liệu thật từ DB (ẩn hoàn toàn nếu chưa có) */}
        {equipmentStats?.hasAnyData ? (
          <div className="mx-3 sm:mx-5 mt-3 p-3 rounded-xl bg-gradient-to-r from-cyan-500/10 via-indigo-500/10 to-amber-500/10 border border-cyan-500/30 flex flex-col gap-2.5 text-xs animate-in fade-in duration-150">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="p-1 rounded-md bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 shrink-0">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div>
                  <span className="font-black text-cyan-700 dark:text-cyan-300 uppercase text-[10.5px] block">
                    {isVi ? "Gợi ý Build Meta" : "Recommended Meta Build"}
                  </span>
                  <span className="text-[10.5px] text-slate-500 dark:text-slate-400">
                    {isVi
                      ? "Dữ liệu thực chiến từ hệ thống Telemetry & Top Guild"
                      : "Live combat telemetry & Top Guild data"}
                  </span>
                </div>
              </div>

              {/* Top Guild Meta Build stats */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {equipmentStats.metaBuild?.top_bond && (
                  <div className="px-2.5 py-1 rounded-lg bg-white/90 dark:bg-slate-800/90 border border-amber-500/30 text-[11px] shadow-2xs">
                    <span className="text-slate-500 dark:text-slate-400">
                      {isVi ? "Bond phổ biến: " : "Common Bond: "}
                    </span>
                    <strong className="text-amber-600 dark:text-amber-400 font-bold">
                      {equipmentStats.metaBuild.top_bond}
                    </strong>
                    {equipmentStats.metaBuild.bond_rate ? (
                      <span className="text-amber-500 font-semibold ml-1">({equipmentStats.metaBuild.bond_rate}%)</span>
                    ) : null}
                  </div>
                )}
                {equipmentStats.metaBuild?.top_sets && (
                  <div className="px-2.5 py-1 rounded-lg bg-white/90 dark:bg-slate-800/90 border border-cyan-500/30 text-[11px] shadow-2xs">
                    <span className="text-slate-500 dark:text-slate-400">
                      {isVi ? "Bộ trang bị chuẩn: " : "Recommended Gear: "}
                    </span>
                    <strong className="text-cyan-600 dark:text-cyan-300 font-bold">
                      {equipmentStats.metaBuild.top_sets}
                    </strong>
                    {equipmentStats.metaBuild.set_rate ? (
                      <span className="text-cyan-500 font-semibold ml-1">({equipmentStats.metaBuild.set_rate}%)</span>
                    ) : null}
                  </div>
                )}
              </div>
            </div>

            {/* Top Bond Cộng Đồng Thực Tế */}
            {equipmentStats.communityBonds.length > 0 && (
              <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800/60 flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 text-[10.5px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                  <Users className="h-3.5 w-3.5 text-indigo-500 dark:text-indigo-400" />
                  <span>{isVi ? "Top Bond cộng đồng:" : "Community Top Bonds:"}</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {equipmentStats.communityBonds.map((cb) => {
                    const bInfo = getBondById(cb.bond_id);
                    return (
                      <div
                        key={cb.bond_id}
                        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-white/80 dark:bg-slate-800/80 border border-indigo-500/20 text-[10.5px]"
                      >
                        {hideNsfwBonds ? (
                          <span className="h-3.5 w-3.5 rounded-xs bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                            <Shield className="h-2.5 w-2.5" />
                          </span>
                        ) : bInfo?.thumbnailUrl ? (
                          <img
                            src={bInfo.thumbnailUrl}
                            alt={bInfo.name}
                            className="h-3.5 w-3.5 rounded-xs object-cover border border-amber-500/30 shrink-0"
                            onError={(e) => {
                              (e.target as HTMLElement).style.display = "none";
                            }}
                          />
                        ) : null}
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          {bInfo?.name || cb.bond_id}
                        </span>
                        <span className="font-bold text-indigo-600 dark:text-indigo-400 text-[10px]">
                          ({cb.usage_count} {isVi ? "lượt" : "uses"})
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ) : null}

        {/* Tab Switcher (Gear vs Bond) */}
        <div className="flex border-b border-slate-200 dark:border-slate-800 px-4 sm:px-5 pt-2 gap-4 bg-slate-50/40 dark:bg-slate-950/20">
          <button
            type="button"
            onClick={() => setActiveTab("gear")}
            className={`pb-2.5 text-xs font-bold transition-all relative ${
              activeTab === "gear"
                ? "text-cyan-600 dark:text-cyan-400"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            {isVi ? "Gear (Tối đa 6 slots)" : "Gear (Max 6 slots)"}
            <span className="ml-1.5 px-1.5 py-0.5 rounded-full text-[10px] bg-slate-200 dark:bg-slate-800 font-semibold">
              {usedSlots}/6
            </span>
            {activeTab === "gear" && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-cyan-500 rounded-full" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("bond")}
            className={`pb-2.5 text-xs font-bold transition-all relative ${
              activeTab === "bond"
                ? "text-cyan-600 dark:text-cyan-400"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            {isVi ? "Bond (Tối đa 1)" : "Bond (Max 1)"}
            <span className={`ml-1.5 px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${
              selectedBond
                ? "bg-amber-500/20 text-amber-600 dark:text-amber-400"
                : "bg-slate-200 dark:bg-slate-800"
            }`}>
              {selectedBond ? "1/1" : "0/1"}
            </span>
            {activeTab === "bond" && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-cyan-500 rounded-full" />
            )}
          </button>
        </div>

        {/* Tab Content Container */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {activeTab === "gear" ? (
            <div className="space-y-4">
              {/* Slots Tracker Banner */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Layers className="h-4 w-4 text-cyan-500" />
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      Gear Slots Tracker
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs font-black px-2 py-0.5 rounded-md ${
                        usedSlots === 6
                          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                          : "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400"
                      }`}
                    >
                      {usedSlots} / 6 Slots
                    </span>
                    {selectedGears.length > 0 && (
                      <button
                        type="button"
                        onClick={handleResetGears}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-500 hover:text-rose-600 dark:text-rose-400 hover:underline ml-2"
                        title={isVi ? "Xóa toàn bộ Gear đã chọn" : "Clear all selected gears"}
                      >
                        <Trash2 className="h-3 w-3" />
                        Reset Gear
                      </button>
                    )}
                  </div>
                </div>

                {/* 6 Visual Segmented Slot Indicators */}
                <div className="grid grid-cols-6 gap-1.5">
                  {[0, 1, 2, 3, 4, 5].map((slotIdx) => {
                    const isFilled = slotIdx < usedSlots;
                    return (
                      <div
                        key={slotIdx}
                        className={`h-2.5 rounded-sm transition-all duration-200 ${
                          isFilled
                            ? "bg-cyan-500 shadow-xs shadow-cyan-500/30"
                            : "bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-slate-700/60"
                        }`}
                      />
                    );
                  })}
                </div>

                {/* Equipped Sets Tag List */}
                <div className="mt-3 flex items-center gap-1.5 flex-wrap min-h-[28px]">
                  {selectedGears.length === 0 ? (
                    <span className="text-xs text-slate-400 dark:text-slate-500 italic">
                      {isVi
                        ? "Chưa chọn Gear nào. Bấm vào các Set bên dưới để trang bị."
                        : "No gear selected. Click sets below to equip."}
                    </span>
                  ) : (
                    selectedGears.map((gearId, idx) => {
                      const gear = getGearById(gearId);
                      if (!gear) return null;
                      return (
                        <div
                          key={`${gearId}-${idx}`}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-white dark:bg-slate-900 border border-cyan-500/40 px-2 py-1 text-xs font-semibold text-slate-800 dark:text-slate-200 shadow-xs"
                        >
                          {gear.icon && gear.icon.trim() ? (
                            <img
                              src={gear.icon}
                              alt={gear.name}
                              className="h-3.5 w-3.5 object-contain"
                            />
                          ) : (
                            <div className="h-3.5 w-3.5 rounded bg-slate-700" />
                          )}
                          <span>{gear.name}</span>
                          <span className="text-[10px] text-cyan-600 dark:text-cyan-400 font-bold">
                            ({gear.requires} pieces)
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveGear(idx)}
                            className="text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 ml-0.5"
                            title="Gỡ set này"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Set 4 (Requires 4) */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                    4-Piece Sets (Requires 4 slots)
                  </h4>
                  <span className="text-[11px] text-slate-500">
                    {isVi ? "Tối đa 1 bộ" : "Max 1 set"}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {fourPieceGears.map((gear) => {
                    const isEquipped = selectedGears.includes(gear.id);
                    const hasOtherFourPiece = selectedGears.some(
                      (id) => getGearById(id)?.requires === 4 && id !== gear.id
                    );
                    const canEquip = remainingSlots >= 4 && !isEquipped && !hasOtherFourPiece;

                    return (
                      <button
                        key={gear.id}
                        type="button"
                        disabled={!canEquip && !isEquipped}
                        onClick={() => {
                          if (isEquipped) {
                            const idx = selectedGears.indexOf(gear.id);
                            handleRemoveGear(idx);
                          } else {
                            handleAddGear(gear);
                          }
                        }}
                        className={`flex items-start gap-2.5 p-2.5 rounded-xl border text-left transition-all ${
                          isEquipped
                            ? "bg-cyan-500/10 border-cyan-500 text-slate-900 dark:text-white ring-1 ring-cyan-500"
                            : canEquip
                            ? "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-cyan-400 dark:hover:border-cyan-500 cursor-pointer"
                            : "bg-slate-100/60 dark:bg-slate-950/40 border-slate-200/50 dark:border-slate-800/40 opacity-50 cursor-not-allowed"
                        }`}
                      >
                        <div className="h-8 w-8 rounded-lg bg-slate-950 p-1 border border-slate-700 shrink-0 flex items-center justify-center">
                          {gear.icon && gear.icon.trim() ? (
                            <img
                              src={gear.icon}
                              alt={gear.name}
                              className="h-full w-full object-contain"
                            />
                          ) : (
                            <div className="h-full w-full rounded bg-slate-800" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold truncate">
                              {gear.name}
                            </span>
                            {isEquipped ? (
                              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-cyan-500 text-white">
                                <Check className="h-2.5 w-2.5 stroke-[3]" />
                              </span>
                            ) : (
                              <span className="text-[10px] text-slate-400">4 pieces</span>
                            )}
                          </div>
                          <p className="text-[11px] text-cyan-600 dark:text-cyan-400 font-semibold mt-0.5 leading-snug">
                            {gear.effect}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Set 2 (Requires 2) */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                    2-Piece Sets (Requires 2 slots)
                  </h4>
                  <span className="text-[11px] text-slate-500">
                    {isVi ? "Có thể xếp chồng" : "Stackable"}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {twoPieceGears.map((gear) => {
                    const equippedCount = selectedGears.filter((id) => id === gear.id).length;
                    const canEquip = remainingSlots >= 2 && equippedCount < 3;

                    return (
                      <button
                        key={gear.id}
                        type="button"
                        disabled={!canEquip && equippedCount === 0}
                        onClick={() => {
                          if (canEquip) {
                            handleAddGear(gear);
                          } else if (equippedCount > 0) {
                            const idx = selectedGears.indexOf(gear.id);
                            handleRemoveGear(idx);
                          }
                        }}
                        className={`flex items-start gap-2.5 p-2.5 rounded-xl border text-left transition-all ${
                          equippedCount > 0
                            ? "bg-cyan-500/10 border-cyan-500 text-slate-900 dark:text-white ring-1 ring-cyan-500"
                            : canEquip
                            ? "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-cyan-400 dark:hover:border-cyan-500 cursor-pointer"
                            : "bg-slate-100/60 dark:bg-slate-950/40 border-slate-200/50 dark:border-slate-800/40 opacity-50 cursor-not-allowed"
                        }`}
                      >
                        <div className="h-8 w-8 rounded-lg bg-slate-950 p-1 border border-slate-700 shrink-0 flex items-center justify-center">
                          {gear.icon && gear.icon.trim() ? (
                            <img
                              src={gear.icon}
                              alt={gear.name}
                              className="h-full w-full object-contain"
                            />
                          ) : (
                            <div className="h-full w-full rounded bg-slate-800" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold truncate">
                              {gear.name}
                            </span>
                            {equippedCount > 0 ? (
                              <span className="flex items-center gap-0.5 px-1.5 py-0.2 rounded-md bg-cyan-500 text-white text-[10px] font-bold">
                                x{equippedCount}
                              </span>
                            ) : (
                              <span className="text-[10px] text-slate-400">2 pieces</span>
                            )}
                          </div>
                          <p className="text-[11px] text-cyan-600 dark:text-cyan-400 font-semibold mt-0.5 leading-snug">
                            {gear.effect}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            /* Bond Selection Tab */
            <div className="space-y-4">
              {/* Active Bond Overview */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-amber-500" />
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      {isVi ? "Bond Đang Chọn (Tối đa 1)" : "Selected Bond (Max 1)"}
                    </span>
                  </div>
                  {selectedBond && (
                    <button
                      type="button"
                      onClick={() => setSelectedBond(null)}
                      className="text-[11px] font-semibold text-rose-500 hover:text-rose-600 dark:text-rose-400 hover:underline"
                    >
                      {isVi ? "Gỡ Bond" : "Remove Bond"}
                    </button>
                  )}
                </div>

                {activeBondData ? (
                  <div className="flex items-center gap-3 mt-3 p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-amber-500/40">
                    {hideNsfwBonds ? (
                      <div className="h-12 w-12 rounded-lg bg-slate-100 dark:bg-slate-800 border border-amber-500/40 shrink-0 flex flex-col items-center justify-center text-amber-600 dark:text-amber-400">
                        <Shield className="h-4 w-4 mb-0.5" />
                        <span className="text-[8px] font-bold uppercase truncate max-w-[44px] px-0.5">
                          {activeBondData.class || "Bond"}
                        </span>
                      </div>
                    ) : activeBondData.thumbnailUrl && activeBondData.thumbnailUrl.trim() ? (
                      <img
                        src={activeBondData.thumbnailUrl}
                        alt={activeBondData.name}
                        className="h-12 w-12 rounded-lg object-cover border border-amber-500/50 shrink-0 bg-slate-950"
                      />
                    ) : (
                      <div className="h-12 w-12 rounded-lg bg-slate-950 border border-amber-500/50 shrink-0 flex items-center justify-center text-amber-500 text-xs font-bold">
                        Bond
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {activeBondData.name}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-600 dark:text-amber-400 font-semibold">
                          Class: {activeBondData.class}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 dark:text-slate-500 italic mt-1">
                    {isVi
                      ? "Chưa chọn Bond. Chọn một Bond bên dưới để trang bị cho nhân vật."
                      : "No Bond selected. Pick a Bond below to equip on this hero."}
                  </p>
                )}
              </div>

              {/* Compatible Bonds List with Search Bar */}
              <div className="space-y-3">
                {/* Search Bar for Bonds */}
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Search className="h-3.5 w-3.5" />
                  </div>
                  <input
                    type="text"
                    value={searchBondTerm}
                    onChange={(e) => setSearchBondTerm(e.target.value)}
                    placeholder={
                      isVi
                        ? "Tìm kiếm Bond theo tiếng Anh hoặc tiếng Việt..."
                        : "Search Bond by English or Vietnamese name..."
                    }
                    className="w-full h-10 pl-9 pr-8 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 transition-all"
                  />
                  {searchBondTerm && (
                    <button
                      type="button"
                      onClick={() => setSearchBondTerm("")}
                      className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                    Bonds ({filteredBonds.length}{searchBondTerm ? `/${compatibleBonds.length}` : ""}) • Class: {character.role} & Any
                  </h4>
                  {searchBondTerm && (
                    <span className="text-[11px] text-amber-500 font-medium">
                      {isVi ? `Đang lọc: "${searchBondTerm}"` : `Filter: "${searchBondTerm}"`}
                    </span>
                  )}
                </div>

                {filteredBonds.length === 0 ? (
                  <div className="text-center py-8 text-xs text-slate-400 dark:text-slate-500 italic bg-slate-50/50 dark:bg-slate-950/30 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
                    {isVi
                      ? `Không tìm thấy Bond nào khớp với "${searchBondTerm}"`
                      : `No Bonds found matching "${searchBondTerm}"`}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {filteredBonds.map((bond) => {
                      const isSelected = selectedBond === bond.id;

                      return (
                        <button
                          key={bond.id}
                          type="button"
                          onClick={() => {
                            setSelectedBond(isSelected ? null : bond.id);
                          }}
                          className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-all ${
                            isSelected
                              ? "bg-amber-500/10 border-amber-500 text-slate-900 dark:text-white ring-1 ring-amber-500 shadow-xs"
                              : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-amber-400/80 cursor-pointer"
                          }`}
                        >
                          <div className="relative h-11 w-11 rounded-lg overflow-hidden border border-slate-300 dark:border-slate-700 shrink-0 bg-slate-100 dark:bg-slate-950">
                            {hideNsfwBonds ? (
                              <div className="h-full w-full flex flex-col items-center justify-center text-amber-600 dark:text-amber-400 bg-slate-100 dark:bg-slate-800">
                                <Shield className="h-4 w-4 mb-0.5" />
                                <span className="text-[8px] font-bold uppercase truncate max-w-[40px] px-0.5">
                                  {bond.class || "Any"}
                                </span>
                              </div>
                            ) : bond.thumbnailUrl && bond.thumbnailUrl.trim() ? (
                              <img
                                src={bond.thumbnailUrl}
                                alt={bond.name}
                                className="h-full w-full object-cover"
                                onError={(e) => {
                                  (e.target as HTMLElement).style.display = "none";
                                }}
                              />
                            ) : (
                              <div className="h-full w-full bg-slate-800 flex items-center justify-center text-slate-500 text-[10px]">
                                No img
                              </div>
                            )}
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-bold truncate">
                                {bond.name}
                              </span>
                              {isSelected && (
                                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-amber-500 text-white shrink-0">
                                  <Check className="h-2.5 w-2.5 stroke-[3]" />
                                </span>
                              )}
                            </div>
                            {bond.name_vi && (
                              <div className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold truncate mt-0.5">
                                {bond.name_vi}
                              </div>
                            )}
                            <span className="text-[10px] text-slate-400 block mt-0.5">
                              Class: {bond.class}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {isVi ? "Trang bị:" : "Equipped:"}
            </span>
            <span className="text-xs font-bold text-cyan-600 dark:text-cyan-400">
              {usedSlots}/6 Slots Gear
            </span>
            <span className="text-xs text-slate-400">•</span>
            <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
              {selectedBond ? "1 Bond" : "0 Bond"}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] px-4 py-2 text-xs font-semibold rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"
            >
              {t("common_cancel", "Hủy")}
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold rounded-xl bg-cyan-500 hover:bg-cyan-600 active:scale-95 text-white shadow-md shadow-cyan-500/20 transition-all"
            >
              <Check className="h-3.5 w-3.5 stroke-[2.5]" />
              {t("common_confirm", "Xác nhận")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
