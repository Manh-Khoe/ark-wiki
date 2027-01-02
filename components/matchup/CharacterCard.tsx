"use client";

import React, { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { useDraggable } from "@dnd-kit/core";
import {
  Character,
  getElementConfig,
  getBondById,
  getGearById,
  BONDS,
  GEARS,
  GearSet,
} from "@/data/mockCharacters";
import { X, Sparkles, ShieldCheck, Users, Shield } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  fetchCharacterEquipmentStats,
  getMasterCharacterRarities,
  CharacterEquipmentStats,
  formatShortCharName,
} from "@/utils/supabase";

export function RoleIconBadge({ role }: { role: string }) {
  const normalized = role.toLowerCase();
  let iconPath = "/icons/warrior.png";
  let label = "Warrior";

  if (normalized.includes("defen")) {
    iconPath = "/icons/defender.png";
    label = "Defender";
  } else if (normalized.includes("vanguard")) {
    iconPath = "/icons/vanguard.png";
    label = "Vanguard";
  } else if (normalized.includes("sniper")) {
    iconPath = "/icons/sniper.png";
    label = "Sniper";
  } else if (normalized.includes("caster")) {
    iconPath = "/icons/caster.png";
    label = "Caster";
  } else if (normalized.includes("medic") || normalized.includes("heal")) {
    iconPath = "/icons/medic.png";
    label = "Medic";
  }

  return (
    <div className="absolute top-0.5 left-0.5 sm:top-1 sm:left-1 z-10 flex h-4 w-4 sm:h-5 sm:w-5 items-center justify-center rounded-[4px] bg-white/95 dark:bg-slate-900/95 border border-slate-300 dark:border-slate-700 shadow-xs p-0.5 pointer-events-none">
      <img
        src={iconPath}
        alt={label}
        width={14}
        height={14}
        className="w-3 h-3 sm:w-3.5 sm:h-3.5 dark:invert"
        style={{ objectFit: "contain", imageRendering: "crisp-edges" }}
      />
    </div>
  );
}

export function ElementIconBadge({ element }: { element: string }) {
  const normalized = element.toLowerCase();
  let iconPath = "/icons/flame.png";
  let label = "Hỏa";

  if (normalized.includes("water") || normalized.includes("thủy")) {
    iconPath = "/icons/water.png";
    label = "Thủy";
  } else if (normalized.includes("nature") || normalized.includes("mộc")) {
    iconPath = "/icons/nature.png";
    label = "Mộc";
  } else if (normalized.includes("light") || normalized.includes("quang")) {
    iconPath = "/icons/light.png";
    label = "Quang";
  } else if (normalized.includes("dark") || normalized.includes("ám")) {
    iconPath = "/icons/dark.png";
    label = "Ám";
  }

  return (
    <div className="absolute top-0.5 right-0.5 sm:top-1 sm:right-1 z-10 flex h-4 w-4 sm:h-5 sm:w-5 items-center justify-center rounded-full shadow-xs p-0.5 pointer-events-none">
      <img
        src={iconPath}
        alt={label}
        width={14}
        height={14}
        className="w-3 h-3 sm:w-3.5 sm:h-3.5"
        style={{ objectFit: "contain", imageRendering: "crisp-edges" }}
      />
    </div>
  );
}

interface CharacterCardProps {
  character: Character;
  bond?: string | null;
  gears?: string[];
  onQuickSelect?: (character: Character) => void;
  onOpenEquipment?: () => void;
  onRemove?: () => void;
  isOverlay?: boolean;
  isSelected?: boolean;
  statusBadge?: string | null;
  isTeamDuplicate?: boolean;
  size?: "sm" | "md" | "lg";
  isDraggable?: boolean;
  dragIdPrefix?: string;
  source?: "picker" | "slot";
  fromSlotId?: string;
  fluidOnMobile?: boolean;
}

function CharacterCard({
  character,
  bond,
  gears,
  onQuickSelect,
  onOpenEquipment,
  onRemove,
  isOverlay = false,
  isSelected = false,
  statusBadge = null,
  isTeamDuplicate = false,
  size = "md",
  isDraggable = true,
  dragIdPrefix = "picker",
  source = "picker",
  fromSlotId,
  fluidOnMobile = false,
}: CharacterCardProps) {
  const { hideNsfwBonds } = useLanguage();
  const [imageError, setImageError] = useState(false);
  const [mounted, setMounted] = useState(false);

  // State cô lập Tooltip cho từng instance thẻ (State Isolation)
  const [isHovered, setIsHovered] = useState(false);
  const [tooltipCoords, setTooltipCoords] = useState<{
    top: number;
    left: number;
    arrowOffset: number;
    showBelow: boolean;
  } | null>(null);

  const cardRef = useRef<HTMLDivElement>(null);

  const [equipmentStats, setEquipmentStats] = useState<CharacterEquipmentStats | null>(null);
  const [liveRarity, setLiveRarity] = useState<number | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setImageError(false);
  }, [character?.avatarUrl]);

  useEffect(() => {
    if (!character) return;
    let active = true;
    getMasterCharacterRarities().then((map) => {
      if (!active) return;
      const keyName = character.name.toLowerCase().trim();
      const keyId = character.id?.toLowerCase().trim();
      const r = map[keyName] ?? (keyId ? map[keyId] : undefined);
      if (r && [3, 4, 5].includes(r)) {
        setLiveRarity(r);
      }
    });
    return () => {
      active = false;
    };
  }, [character]);

  const displayRarity = liveRarity ?? character?.rarity ?? character?.stars ?? 5;

  useEffect(() => {
    if (isHovered && !equipmentStats && character) {
      fetchCharacterEquipmentStats(character.name, character.id).then((stats) => {
        setEquipmentStats(stats);
      });
    }
  }, [isHovered, character, equipmentStats]);

  const bondData = getBondById(bond);
  const gearsData = (gears || []).map((id) => getGearById(id)).filter(Boolean) as GearSet[];
  const hasAnyEquipment = Boolean(bondData || gearsData.length > 0);

  const draggableHook = useDraggable({
    id: `${dragIdPrefix}-${fromSlotId || character.id}`,
    data: {
      character,
      source,
      fromSlotId,
      bond,
      gears,
    },
    disabled: !isDraggable,
  });

  const { attributes, listeners, setNodeRef, isDragging } = draggableHook;

  // Tắt Tooltip ngay khi bắt đầu kéo thẻ
  useEffect(() => {
    if (isDragging) {
      setIsHovered(false);
    }
  }, [isDragging]);

  // Hàm tính toán tọa độ Tooltip với kiểm tra va chạm viewport và navbar
  const getTooltipCoords = () => {
    if (!cardRef.current) return null;
    const rect = cardRef.current.getBoundingClientRect();
    const cardCenterX = rect.left + rect.width / 2;
    const tooltipWidth = 240;
    const padding = 12;

    let adjustedLeft = cardCenterX;
    if (adjustedLeft - tooltipWidth / 2 < padding) {
      adjustedLeft = padding + tooltipWidth / 2;
    } else if (adjustedLeft + tooltipWidth / 2 > window.innerWidth - padding) {
      adjustedLeft = window.innerWidth - padding - tooltipWidth / 2;
    }

    const arrowOffset = cardCenterX - adjustedLeft;
    // Cần tối thiểu 260px phía trên (chiều cao tooltip ~200px + navbar sticky 64px)
    // Nếu khoảng trống phía trên < 260px (như khi thẻ nằm trên Bàn Chiến Thuật), hiển thị phía dưới thẻ
    const spaceAbove = rect.top;
    const showBelow = spaceAbove < 260;

    return {
      top: showBelow ? rect.bottom + 8 : rect.top - 8,
      left: adjustedLeft,
      arrowOffset,
      showBelow,
    };
  };

  // Cập nhật vị trí Tooltip khi cuộn trang hoặc resize
  useEffect(() => {
    if (!isHovered) return;

    const updatePosition = () => {
      const coords = getTooltipCoords();
      if (coords) setTooltipCoords(coords);
    };

    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);
    return () => {
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [isHovered]);

  const handleMouseEnter = () => {
    if (isDragging || isOverlay) return;
    const coords = getTooltipCoords();
    if (coords) {
      setTooltipCoords(coords);
      setIsHovered(true);
    }
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
  };

  const avatarSrc =
    !imageError && character.avatarUrl
      ? character.avatarUrl
      : `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(
          character.name
        )}&backgroundColor=0f172a`;

  const sizeClasses = fluidOnMobile
    ? "w-full md:w-20"
    : {
        sm: "w-14 sm:w-16",
        md: "w-16 sm:w-20",
        lg: "w-20 sm:w-24",
      }[size];

  const handleClick = (e: React.MouseEvent) => {
    setIsHovered(false);
    if (onOpenEquipment) {
      e.stopPropagation();
      onOpenEquipment();
    } else if (onQuickSelect) {
      onQuickSelect(character);
    }
  };

  const setCombinedRef = (node: HTMLDivElement | null) => {
    (cardRef as React.MutableRefObject<HTMLDivElement | null>).current = node;
    if (isDraggable) {
      setNodeRef(node);
    }
  };

  return (
    <>
      <div
        ref={setCombinedRef}
        {...(isDraggable ? listeners : {})}
        {...(isDraggable ? attributes : {})}
        onClick={handleClick}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className={`group relative flex flex-col items-center select-none transition-all duration-150 ${sizeClasses} ${
          isDraggable ? "cursor-grab active:cursor-grabbing touch-none" : ""
        } ${
          isTeamDuplicate && !isDragging && !isOverlay ? "opacity-55" : ""
        } ${
          isDraggable && isDragging
            ? "opacity-50 ring-2 ring-dashed ring-cyan-500/60 dark:ring-cyan-400/60 bg-slate-100 dark:bg-slate-800/80 rounded-md pointer-events-none"
            : "hover:-translate-y-0.5"
        } ${
          isSelected && !isDragging && !isOverlay
            ? "ring-2 ring-cyan-500 dark:ring-cyan-400 bg-cyan-50 dark:bg-cyan-950/50 rounded-md p-0.5 shadow-sm"
            : ""
        } ${
          isOverlay
            ? "shadow-2xl scale-105 z-50 ring-2 ring-cyan-500 dark:ring-cyan-400 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 p-1 rounded-md cursor-grabbing pointer-events-none"
            : ""
        }`}
      >
        {/* Remove Button for slot cards */}
        {onRemove && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsHovered(false);
              onRemove();
            }}
            className={`absolute -top-1.5 -right-1.5 z-30 flex items-center justify-center rounded-full bg-rose-500 text-white shadow-md hover:bg-rose-600 transition-colors ${
              fluidOnMobile ? "h-4 w-4 md:h-5 md:w-5" : "h-5 w-5"
            }`}
          >
            <X className={fluidOnMobile ? "h-2.5 w-2.5 md:h-3 md:w-3 stroke-[3]" : "h-3 w-3 stroke-[3]"} />
          </button>
        )}

        {/* Main Square Avatar Frame */}
        <div className="relative aspect-square w-full rounded-md overflow-hidden border border-slate-300 dark:border-slate-700/80 bg-slate-100 dark:bg-slate-900 shadow-xs group-hover:border-cyan-400 dark:group-hover:border-cyan-400 transition-colors">
          {avatarSrc && avatarSrc.trim() && !imageError ? (
            <img
              src={avatarSrc}
              alt={character.name}
              className="h-full w-full object-cover object-center"
              loading="lazy"
              onError={() => setImageError(true)}
            />
          ) : (
            <div className="h-full w-full bg-slate-800 flex items-center justify-center text-slate-400 text-xs font-bold">
              {character.name.slice(0, 2).toUpperCase()}
            </div>
          )}

          {/* Top-Left: Class Icon Badge */}
          <RoleIconBadge role={character.role} />

          {/* Top-Right: Element Icon Badge */}
          <ElementIconBadge element={character.element} />

          {/* Bottom-Left: DUY NHẤT 1 Mini-Badge của Bond */}
          {bondData && (
            <div className="absolute bottom-1 left-1 z-10 flex h-3.5 w-3.5 sm:h-4 sm:w-4 items-center justify-center rounded-[3px] bg-amber-950/90 border border-amber-400 shadow-md overflow-hidden pointer-events-none">
              {hideNsfwBonds ? (
                <Shield className="h-2.5 w-2.5 text-amber-300" />
              ) : bondData.thumbnailUrl && bondData.thumbnailUrl.trim() ? (
                <img
                  src={bondData.thumbnailUrl}
                  alt={bondData.name}
                  className="h-full w-full object-cover"
                  loading="lazy"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = "none";
                  }}
                />
              ) : (
                <span className="text-[8px] text-amber-300 font-bold">B</span>
              )}
            </div>
          )}

          {/* Bottom-Right: Star Rarity Badge (5★ / 4★ / 3★) */}
          <div className="absolute bottom-1 right-1 z-10 flex items-center gap-0.5 rounded-[3px] bg-black/85 px-1 py-0.2 text-[9px] font-bold text-white shadow-xs border border-white/10 leading-none pointer-events-none">
            <span>{displayRarity}</span>
            <span
              className={`text-[8px] ${
                displayRarity === 5
                  ? "text-amber-400"
                  : displayRarity === 4
                  ? "text-purple-400"
                  : "text-sky-400"
              }`}
            >
              ★
            </span>
          </div>

          {/* Picker Status Badge (khi tướng đã nằm trong đội hình) */}
          {statusBadge && (
            <div
              className={`absolute inset-x-0 bottom-0 z-20 py-0.5 px-1 text-center text-[9px] font-black uppercase tracking-tight leading-tight pointer-events-none ${
                isTeamDuplicate
                  ? "bg-amber-500/95 text-slate-950"
                  : "bg-slate-900/85 text-cyan-300"
              }`}
            >
              {statusBadge}
            </div>
          )}
        </div>

        {/* Character Name centered below (bỏ truncate để không cắt 2 đầu chuỗi đã rút gọn từ formatShortCharName) */}
        <span
          title={character.name}
          className={`mt-1 w-full text-center whitespace-nowrap leading-tight tracking-tight font-medium transition-colors block overflow-hidden ${
            fluidOnMobile
              ? "text-[10px] md:text-xs"
              : size === "sm"
              ? "text-[10px] sm:text-[10.5px]"
              : "text-[11px] sm:text-xs"
          } ${
            isSelected
              ? "text-cyan-700 dark:text-cyan-300 font-bold"
              : "text-slate-800 dark:text-slate-200 group-hover:text-cyan-600 dark:group-hover:text-cyan-400"
          }`}
        >
          {formatShortCharName(character.name, fluidOnMobile ? 9 : size === "sm" ? 11 : 12)}
        </span>
      </div>

      {/* RICH HOVER TOOLTIP VIA REACT PORTAL (Gộp hàng ngang inline, siêu tinh gọn) */}
      {mounted &&
        isHovered &&
        !isDragging &&
        !isOverlay &&
        tooltipCoords &&
        createPortal(
          <div
            style={{
              position: "fixed",
              top: tooltipCoords.top,
              left: tooltipCoords.left,
              transform: tooltipCoords.showBelow
                ? "translate(-50%, 0)"
                : "translate(-50%, -100%)",
              zIndex: 99999,
            }}
            className="pointer-events-none min-w-[270px] max-w-[320px] rounded-xl bg-slate-900/95 dark:bg-slate-950/95 border border-slate-700/90 shadow-2xl p-2.5 text-slate-100 text-xs backdrop-blur-md animate-in fade-in zoom-in-95 duration-100 select-none"
          >
            {/* Header Tooltip: Tên, Role, Element */}
            <div className="flex items-center justify-between gap-1.5 pb-1.5 border-b border-slate-800">
              <span className="font-bold text-xs text-white truncate max-w-[130px]">
                {character.name}
              </span>
              <div className="flex items-center gap-1 shrink-0">
                <span className="text-[9.5px] font-semibold px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 border border-slate-700">
                  {character.role}
                </span>
                <span className="text-[9.5px] font-semibold px-1.5 py-0.2 rounded bg-cyan-950 text-cyan-300 border border-cyan-800">
                  {getElementConfig(character.element).label}
                </span>
              </div>
            </div>

            {/* Nội Dung: Đã trang bị vs Thống kê thực chiến từ Supabase */}
            {hasAnyEquipment ? (
              <div className="pt-1.5 space-y-1.5">
                {bondData && (
                  <div>
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">
                      Bond Đã Lắp
                    </span>
                    <div className="flex items-center gap-2 p-1.5 rounded-lg bg-slate-800/80 border border-amber-500/30">
                      {hideNsfwBonds ? (
                        <div className="h-5 w-5 rounded bg-slate-900 border border-amber-500/40 shrink-0 flex items-center justify-center text-amber-400">
                          <Shield className="h-3 w-3" />
                        </div>
                      ) : bondData.thumbnailUrl && bondData.thumbnailUrl.trim() ? (
                        <img
                          src={bondData.thumbnailUrl}
                          alt={bondData.name}
                          className="h-5 w-5 rounded object-cover border border-amber-500/40 shrink-0 bg-slate-950"
                          onError={(e) => {
                            (e.target as HTMLElement).style.display = "none";
                          }}
                        />
                      ) : (
                        <div className="h-5 w-5 rounded bg-slate-950 border border-amber-500/40 shrink-0" />
                      )}
                      <span className="font-bold text-white block truncate text-[10.5px]">
                        {bondData.name}
                      </span>
                    </div>
                  </div>
                )}

                {gearsData.length > 0 && (
                  <div>
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">
                      Gear Đã Lắp
                    </span>
                    <div className="flex items-center gap-2 p-1.5 rounded-lg bg-slate-800/80 border border-cyan-500/30">
                      {/* Xếp các Icon Gear nằm ngang liền kề nhau */}
                      <div className="flex flex-row items-center gap-1 shrink-0">
                        {gearsData.map((gear, idx) =>
                          gear ? (
                            gear.icon && gear.icon.trim() ? (
                              <img
                                key={`${gear.id}-${idx}`}
                                src={gear.icon}
                                alt={gear.name}
                                className="h-4 w-4 object-contain"
                              />
                            ) : (
                              <div
                                key={`${gear.id}-${idx}`}
                                className="h-4 w-4 rounded bg-slate-700/50"
                              />
                            )
                          ) : null
                        )}
                      </div>
                      {/* Ghép tên các set lại thành một chuỗi, không hiển thị effect text */}
                      <span className="font-bold text-white text-[10.5px] truncate">
                        {gearsData.map((g) => g?.name).filter(Boolean).join(" ")}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            ) : null}

            {/* Khối Thống kê Trang Bị Thực Chiến (Kết hợp Nguồn 1: master_characters & Nguồn 2: character_bond_stats) */}
            {equipmentStats?.hasAnyData ? (
              <div className={`${hasAnyEquipment ? "mt-2 pt-1.5 border-t border-slate-800" : "pt-1.5"} space-y-1.5`}>
                <div className="flex items-center gap-1 text-[9px] font-black text-cyan-400 uppercase tracking-wider">
                  <Sparkles className="h-2.5 w-2.5 text-cyan-400" />
                  <span>Thống kê Meta Top Guild</span>
                </div>

                {/* Nguồn 1: meta_build từ master_characters */}
                {equipmentStats.metaBuild?.top_bond && (
                  <div className="flex flex-col gap-0.5 text-[10px] bg-slate-800/80 px-2 py-1.5 rounded border border-slate-700/80">
                    <div className="flex items-center justify-between text-slate-400 text-[9.5px]">
                      <span>Bond phổ biến:</span>
                      {equipmentStats.metaBuild.bond_rate ? (
                        <span className="text-amber-400 font-semibold ml-1">
                          ({equipmentStats.metaBuild.bond_rate}%)
                        </span>
                      ) : null}
                    </div>
                    <span className="font-bold text-white break-words text-[10px] leading-snug">
                      {equipmentStats.metaBuild.top_bond}
                    </span>
                  </div>
                )}

                {equipmentStats.metaBuild?.top_sets && (
                  <div className="flex flex-col gap-0.5 text-[10px] bg-slate-800/80 px-2 py-1.5 rounded border border-slate-700/80">
                    <div className="flex items-center justify-between text-slate-400 text-[9.5px]">
                      <span>Bộ trang bị chuẩn:</span>
                      {equipmentStats.metaBuild.set_rate ? (
                        <span className="text-cyan-400 font-semibold ml-1">
                          ({equipmentStats.metaBuild.set_rate}%)
                        </span>
                      ) : null}
                    </div>
                    <span className="font-bold text-cyan-300 break-words text-[10px] leading-snug">
                      {equipmentStats.metaBuild.top_sets}
                    </span>
                  </div>
                )}

                {/* Nguồn 2: Top Bond Cộng Đồng từ View character_bond_stats */}
                {equipmentStats.communityBonds.length > 0 && (
                  <div className="pt-1 space-y-1">
                    <div className="flex items-center gap-1 text-[9px] font-semibold text-slate-400 uppercase tracking-wider">
                      <Users className="h-2.5 w-2.5 text-indigo-400" />
                      <span>Top Bond Cộng Đồng Dùng:</span>
                    </div>
                    <div className="space-y-0.5">
                      {equipmentStats.communityBonds.map((cb) => {
                        const bInfo = getBondById(cb.bond_id);
                        return (
                          <div
                            key={cb.bond_id}
                            className="flex items-center justify-between text-[9.5px] px-1.5 py-0.5 rounded bg-slate-800/60 border border-slate-700/50"
                          >
                            <div className="flex items-center gap-1 min-w-0">
                              {hideNsfwBonds ? (
                                <span className="w-3.5 h-3.5 rounded bg-slate-900 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                                  <Shield className="h-2.5 w-2.5" />
                                </span>
                              ) : bInfo?.thumbnailUrl ? (
                                <img
                                  src={bInfo.thumbnailUrl}
                                  alt={bInfo.name}
                                  className="w-3.5 h-3.5 rounded object-cover shrink-0"
                                />
                              ) : null}
                              <span className="font-medium text-slate-200 truncate max-w-[150px]">
                                {bInfo?.name || cb.bond_id}
                              </span>
                            </div>
                            <span className="font-mono text-cyan-400 text-[9px] shrink-0 font-bold ml-1">
                              {cb.usage_count} lượt
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ) : !hasAnyEquipment ? (
              /* Khi chưa có trang bị và hoàn toàn không có dữ liệu thật từ cả 2 nguồn */
              <div className="pt-2 pb-1 text-center border-t border-slate-800/80">
                <p className="text-[10px] text-slate-400 italic">
                  Chưa có dữ liệu thống kê trang bị cho tướng này
                </p>
              </div>
            ) : null}

            {/* Hint nếu thẻ nằm trên Bàn Chiến Thuật */}
            {onOpenEquipment && (
              <div className="mt-1.5 pt-1 border-t border-slate-800/80 text-[9px] text-center text-cyan-400 font-medium">
                Bấm vào thẻ để tùy chỉnh Bond & Gear
              </div>
            )}

            {/* Mũi tên chỉ vào tâm thẻ */}
            <div
              style={{
                left: `calc(50% + ${tooltipCoords.arrowOffset || 0}px)`,
              }}
              className={`absolute -translate-x-1/2 border-4 border-transparent ${
                tooltipCoords.showBelow
                  ? "-top-2 border-b-slate-700/90"
                  : "-bottom-2 border-t-slate-700/90"
              }`}
            />
          </div>,
          document.body
        )}
    </>
  );
}

export default React.memo(CharacterCard);
